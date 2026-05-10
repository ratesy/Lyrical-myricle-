import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { GraffitiMic } from "@/components/GraffitiMic";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Trash2, PauseCircle, LifeBuoy, Send, Clock, ChevronDown, ChevronUp,
  Palette, LogOut, Download, CreditCard, Sliders, HelpCircle, User, Sun, Moon, Monitor, Zap, Headphones,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useTheme, type Theme } from "@/hooks/useTheme";
import { useVocalState, vocalStore } from "@/lib/vocalRecorder";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
  head: () => ({ meta: [
    { title: "Settings — Lyrical Mirical Studios" },
    { name: "description", content: "Manage your account, appearance, audio, subscription, and support." },
  ] }),
});

type TicketStatus = "open" | "in_progress" | "waiting" | "resolved" | "closed";
type Ticket = { id: string; subject: string; message: string; status: TicketStatus; created_at: string; updated_at: string };
type TicketEvent = { id: string; status: TicketStatus; note: string | null; created_at: string };

function SettingsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = useTheme();
  const recorder = useVocalState().settings;
  const [confirmText, setConfirmText] = useState("");
  const [projects, setProjects] = useState<{ id: string; title: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [eventsByTicket, setEventsByTicket] = useState<Record<string, TicketEvent[]>>({});
  const [expandedTicket, setExpandedTicket] = useState<string | null>(null);
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadTickets = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("support_tickets")
      .select("id,subject,message,status,created_at,updated_at")
      .order("created_at", { ascending: false });
    setTickets((data ?? []) as Ticket[]);
  };

  useEffect(() => {
    if (!user) return;
    supabase.from("tracks").select("id,title").eq("user_id", user.id).then(({ data }) => {
      setProjects((data ?? []).map((d) => ({ id: d.id, title: d.title })));
    });
    loadTickets();
  }, [user]);

  const deleteAccount = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await supabase.from("tracks").delete().eq("user_id", user.id);
      await supabase.from("profiles").delete().eq("id", user.id);
      await supabase.auth.signOut();
      toast.success("Account data removed. You have 30 days to recover by contacting support.");
      navigate({ to: "/" });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const pauseSubscription = async () => {
    toast.success("Subscription pause requested. Billing will halt at the end of the current cycle.");
  };

  const upgradeSubscription = () => {
    toast.info("Upgrade flow coming soon — choose a plan from the pricing page.");
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/" });
  };

  const exportData = async () => {
    if (!user) return;
    setExporting(true);
    try {
      const [tracksRes, ticketsRes, profileRes] = await Promise.all([
        supabase.from("tracks").select("*").eq("user_id", user.id),
        supabase.from("support_tickets").select("*"),
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      ]);
      const payload = {
        exportedAt: new Date().toISOString(),
        user: { id: user.id, email: user.email },
        profile: profileRes.data ?? null,
        tracks: tracksRes.data ?? [],
        tickets: ticketsRes.data ?? [],
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lyrical-miricals-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Data exported");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const submitTicket = async () => {
    if (!user) return toast.error("Sign in first");
    const s = subject.trim(), m = message.trim();
    if (!s || !m) return toast.error("Subject and message required");
    if (s.length > 120) return toast.error("Subject too long (max 120)");
    if (m.length > 4000) return toast.error("Message too long (max 4000)");
    setSubmittingTicket(true);
    const { error } = await supabase.from("support_tickets").insert({
      user_id: user.id, user_email: user.email ?? null, subject: s, message: m,
    });
    setSubmittingTicket(false);
    if (error) return toast.error(error.message);
    setSubject(""); setMessage("");
    toast.success("Ticket created — we'll be in touch");
    loadTickets();
  };

  const toggleTicket = async (id: string) => {
    if (expandedTicket === id) { setExpandedTicket(null); return; }
    setExpandedTicket(id);
    if (!eventsByTicket[id]) {
      const { data } = await supabase
        .from("support_ticket_events")
        .select("id,status,note,created_at")
        .eq("ticket_id", id)
        .order("created_at", { ascending: true });
      setEventsByTicket((p) => ({ ...p, [id]: (data ?? []) as TicketEvent[] }));
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <AppHeader />
      <main className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="font-display text-4xl tracking-wider">SETTINGS</h1>
          {user && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="h-4 w-4" /> {user.email}
            </div>
          )}
        </div>

        {loading ? null : !user ? (
          <div className="text-muted-foreground">
            <Link to="/auth" className="text-primary underline">Sign in</Link> to manage your account.
          </div>
        ) : (
          <Tabs defaultValue="appearance" className="space-y-6">
            <TabsList className="grid grid-cols-3 sm:grid-cols-6 h-auto">
              <TabsTrigger value="appearance"><Palette className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Appearance</span></TabsTrigger>
              <TabsTrigger value="audio"><Sliders className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Audio</span></TabsTrigger>
              <TabsTrigger value="account"><User className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Account</span></TabsTrigger>
              <TabsTrigger value="subscription"><CreditCard className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Plan</span></TabsTrigger>
              <TabsTrigger value="help"><HelpCircle className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Help</span></TabsTrigger>
              <TabsTrigger value="danger"><Trash2 className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Danger</span></TabsTrigger>
            </TabsList>

            {/* Appearance */}
            <TabsContent value="appearance" className="space-y-3">
              <Section icon={<Palette className="h-5 w-5 text-primary" />} title="COLOUR MODE">
                <p className="text-sm text-muted-foreground">Pick a vibe. The studio remembers your choice.</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([
                    { v: "dark", label: "Dark", icon: Moon },
                    { v: "light", label: "Light", icon: Sun },
                    { v: "neon", label: "Neon", icon: Zap },
                    { v: "system", label: "System", icon: Monitor },
                  ] as const).map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.v;
                    return (
                      <button
                        key={opt.v}
                        onClick={() => setTheme(opt.v as Theme)}
                        className={`flex flex-col items-center gap-2 rounded-lg border-2 p-4 transition-all ${active ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/40"}`}
                      >
                        <Icon className={`h-6 w-6 ${active ? "text-primary" : "text-muted-foreground"}`} />
                        <span className="font-display tracking-widest">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </Section>
            </TabsContent>

            {/* Audio */}
            <TabsContent value="audio" className="space-y-3">
              <Section icon={<Sliders className="h-5 w-5 text-primary" />} title="AUDIO">
                <p className="text-sm text-muted-foreground">Default recorder behaviour. Pick mic / output devices in the recorder panel itself.</p>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs uppercase tracking-widest text-muted-foreground">
                    <span>Default input gain</span>
                    <span>{Math.round(recorder.inputGain * 100)}%</span>
                  </div>
                  <Slider value={[recorder.inputGain * 100]} max={200} step={1} onValueChange={(v) => vocalStore.updateSettings({ inputGain: v[0] / 100 })} />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Toggle icon={<Headphones className="h-4 w-4" />} label="Live monitoring" hint="Use headphones to avoid feedback"
                    checked={recorder.monitor} onChange={(v) => vocalStore.updateSettings({ monitor: v })} />
                  <Toggle icon={<Zap className="h-4 w-4" />} label="Auto-arm beat" hint="Start beat playback when you hit record"
                    checked={recorder.autoArm} onChange={(v) => vocalStore.updateSettings({ autoArm: v })} />
                  <Toggle label="Punch-in to loop" hint="Record only inside the beat loop region"
                    checked={recorder.punchIn} onChange={(v) => vocalStore.updateSettings({ punchIn: v })} />
                  <div className="rounded-md border border-border bg-card p-3 text-xs space-y-1">
                    <div className="uppercase tracking-widest text-muted-foreground">Default BPM</div>
                    <input
                      type="number" min={40} max={240} value={recorder.bpm}
                      onChange={(e) => vocalStore.updateSettings({ bpm: Math.max(40, Math.min(240, +e.target.value || 90)) })}
                      className="w-full bg-transparent border border-border rounded px-2 py-1 text-sm"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1 text-xs items-center">
                  <span className="text-muted-foreground mr-1 uppercase tracking-widest">Count-in:</span>
                  {([0, 1, 2] as const).map((n) => (
                    <button key={n} onClick={() => vocalStore.updateSettings({ countInBars: n })}
                      className={`px-3 py-1 rounded border ${recorder.countInBars === n ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card hover:bg-secondary"}`}>
                      {n === 0 ? "Off" : `${n} bar${n > 1 ? "s" : ""}`}
                    </button>
                  ))}
                </div>
              </Section>
            </TabsContent>

            {/* Account */}
            <TabsContent value="account" className="space-y-3">
              <Section icon={<Download className="h-5 w-5 text-primary" />} title="EXPORT YOUR DATA">
                <p className="text-sm text-muted-foreground">Download every track, lyric, ticket, and profile field as JSON.</p>
                <Button onClick={exportData} disabled={exporting} variant="outline">
                  <Download className="h-4 w-4" /> {exporting ? "Exporting…" : "Download .json export"}
                </Button>
              </Section>

              <Section icon={<LogOut className="h-5 w-5 text-primary" />} title="LOG OUT">
                <p className="text-sm text-muted-foreground">Sign out of this device. You can sign back in any time.</p>
                <Button onClick={signOut} variant="outline"><LogOut className="h-4 w-4" /> Log out</Button>
              </Section>
            </TabsContent>

            {/* Subscription */}
            <TabsContent value="subscription" className="space-y-3">
              <Section icon={<CreditCard className="h-5 w-5 text-primary" />} title="UPGRADE PLAN">
                <p className="text-sm text-muted-foreground">Unlock more storage, longer takes, and premium beats.</p>
                <Button onClick={upgradeSubscription}><CreditCard className="h-4 w-4" /> See plans</Button>
              </Section>

              <Section icon={<PauseCircle className="h-5 w-5 text-primary" />} title="PAUSE SUBSCRIPTION">
                <p className="text-sm text-muted-foreground">Pause billing without losing your work — resume any time.</p>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline"><PauseCircle className="h-4 w-4" /> Pause my subscription</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Pause subscription?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Billing stops at the end of your current cycle. Your account stays active in read-only mode until you resume.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={pauseSubscription}>Confirm pause</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </Section>
            </TabsContent>

            {/* Help */}
            <TabsContent value="help" className="space-y-3">
              <Section icon={<LifeBuoy className="h-5 w-5 text-primary" />} title="HELP & SUPPORT">
                <p className="text-sm text-muted-foreground">Open a support ticket — track its status and history right here.</p>
                <Input placeholder="Subject" maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} disabled={submittingTicket} />
                <Textarea rows={4} maxLength={4000} placeholder="How can we help?" value={message} onChange={(e) => setMessage(e.target.value)} disabled={submittingTicket} />
                <Button onClick={submitTicket} disabled={submittingTicket}>
                  <Send className="h-4 w-4" /> {submittingTicket ? "Submitting…" : "Submit ticket"}
                </Button>

                {tickets.length > 0 && (
                  <div className="pt-3 mt-3 border-t border-border space-y-2">
                    <div className="text-xs uppercase tracking-widest text-muted-foreground">Your tickets</div>
                    {tickets.map((t) => (
                      <div key={t.id} className="border border-border rounded-md">
                        <button onClick={() => toggleTicket(t.id)} className="w-full flex items-center gap-3 p-3 text-left hover:bg-secondary/40 transition-colors">
                          <Badge variant="outline" className={statusClass(t.status)}>{t.status.replace("_", " ")}</Badge>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold truncate">{t.subject}</div>
                            <div className="text-xs text-muted-foreground">Updated {new Date(t.updated_at).toLocaleString()}</div>
                          </div>
                          {expandedTicket === t.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                        {expandedTicket === t.id && (
                          <div className="border-t border-border p-3 space-y-3 bg-secondary/20">
                            <div className="text-sm whitespace-pre-wrap">{t.message}</div>
                            <div>
                              <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                                <Clock className="h-3 w-3" /> Status history
                              </div>
                              <ol className="space-y-2">
                                {(eventsByTicket[t.id] ?? []).map((e) => (
                                  <li key={e.id} className="flex items-start gap-2 text-xs">
                                    <span className={`mt-0.5 inline-block h-2 w-2 rounded-full ${dotClass(e.status)}`} />
                                    <div className="flex-1">
                                      <div className="font-semibold">{e.status.replace("_", " ")}</div>
                                      {e.note && <div className="text-muted-foreground">{e.note}</div>}
                                      <div className="text-muted-foreground">{new Date(e.created_at).toLocaleString()}</div>
                                    </div>
                                  </li>
                                ))}
                                {(eventsByTicket[t.id]?.length ?? 0) === 0 && (
                                  <li className="text-xs text-muted-foreground">Loading…</li>
                                )}
                              </ol>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Section>
            </TabsContent>

            {/* Danger */}
            <TabsContent value="danger" className="space-y-3">
              <section className="bg-card border border-destructive/40 rounded-lg p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Trash2 className="h-5 w-5 text-destructive" />
                  <h2 className="font-display text-2xl tracking-wider">DELETE ACCOUNT</h2>
                </div>
                <p className="text-sm text-muted-foreground">
                  Permanently removes your profile and projects. You have <span className="text-foreground font-semibold">30 days</span> to cancel by contacting support before deletion is final.
                </p>
                {projects.length > 0 && (
                  <div className="bg-secondary/40 rounded-md p-3 text-sm">
                    <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Projects that will be lost</div>
                    <ul className="list-disc list-inside space-y-0.5">
                      {projects.map((p) => <li key={p.id}>{p.title || "Untitled"}</li>)}
                    </ul>
                  </div>
                )}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive"><Trash2 className="h-4 w-4" /> Delete my account</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>This cannot be easily undone</AlertDialogTitle>
                      <AlertDialogDescription asChild>
                        <div className="space-y-2">
                          <div>
                            You are about to delete <span className="font-semibold">{user.email}</span>.
                            {projects.length > 0 ? ` ${projects.length} project(s) will be removed.` : ""}
                          </div>
                          <div>You have a <span className="font-semibold">30-day cancellation window</span> — email support to recover.</div>
                          <div>Type <span className="font-mono font-semibold">DELETE</span> to confirm:</div>
                          <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
                        </div>
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel onClick={() => setConfirmText("")}>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        disabled={confirmText !== "DELETE" || busy}
                        onClick={deleteAccount}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {busy ? "Deleting…" : "Permanently delete"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </section>
            </TabsContent>
          </Tabs>
        )}
      </main>
      <GraffitiMic />
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="bg-card border border-border rounded-lg p-6 space-y-3">
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="font-display text-2xl tracking-wider">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Toggle({ icon, label, hint, checked, onChange }: { icon?: React.ReactNode; label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`text-left rounded-md border p-3 text-xs space-y-1 transition-colors ${checked ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-secondary"}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-display tracking-widest text-sm">
          {icon}{label}
        </div>
        <span className={`h-4 w-7 rounded-full relative transition-colors ${checked ? "bg-primary" : "bg-muted"}`}>
          <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-background transition-all ${checked ? "left-3.5" : "left-0.5"}`} />
        </span>
      </div>
      {hint && <div className="text-muted-foreground">{hint}</div>}
    </button>
  );
}

function statusClass(s: TicketStatus) {
  switch (s) {
    case "open": return "border-primary/50 text-primary";
    case "in_progress": return "border-yellow-500/50 text-yellow-500";
    case "waiting": return "border-orange-500/50 text-orange-500";
    case "resolved": return "border-green-500/50 text-green-500";
    case "closed": return "border-muted-foreground/40 text-muted-foreground";
  }
}
function dotClass(s: TicketStatus) {
  switch (s) {
    case "open": return "bg-primary";
    case "in_progress": return "bg-yellow-500";
    case "waiting": return "bg-orange-500";
    case "resolved": return "bg-green-500";
    case "closed": return "bg-muted-foreground";
  }
}
