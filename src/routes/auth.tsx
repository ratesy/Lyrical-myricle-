import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { Check, X } from "lucide-react";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({ meta: [{ title: "Sign in — Lyrical Mirical Studios" }] }),
});

const signupSchema = z.object({
  name: z.string().trim().max(50, "Display name must be 50 characters or fewer").optional(),
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z
    .string()
    .min(6, "At least 6 characters")
    .max(72, "At most 72 characters")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/\d/, "Include at least one number"),
});

const signinSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(1, "Enter your password").max(72),
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  // If already signed in, bounce back to studio.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
  }, [navigate]);

  // Live password strength rules — only meaningful in signup mode.
  const rules = useMemo(
    () => [
      { label: "At least 6 characters", ok: password.length >= 6 },
      { label: "Contains a letter", ok: /[A-Za-z]/.test(password) },
      { label: "Contains a number", ok: /\d/.test(password) },
    ],
    [password],
  );
  const passedRules = rules.filter((r) => r.ok).length;
  const strengthLabel = ["Too short", "Weak", "Okay", "Strong"][passedRules];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    const parsed =
      mode === "signup"
        ? signupSchema.safeParse({ name, email, password })
        : signinSchema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the form");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name || email.split("@")[0] },
          },
        });
        if (error) throw error;
        toast.success("Account created — check your email to confirm.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back.");
        navigate({ to: "/" });
      }
    } catch (err: any) {
      toast.error(err.message ?? "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error(result.error.message ?? "Google sign-in failed");
        return;
      }
      if (result.redirected) return;
      navigate({ to: "/" });
    } finally {
      setBusy(false);
    }
  };

  const apple = async () => {
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth("apple", {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        toast.error(result.error.message ?? "Apple sign-in failed");
        return;
      }
      if (result.redirected) return;
      navigate({ to: "/" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-card border border-border rounded-xl p-8 space-y-6">
        <div className="text-center"><Logo /></div>
        <div className="flex gap-1 bg-secondary rounded-md p-1">
          {(["signin", "signup"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)}
              className={`flex-1 py-1.5 rounded text-xs uppercase tracking-widest transition-colors ${mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {m === "signin" ? "Sign In" : "Sign Up"}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && (
            <Input placeholder="Display name" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />
          )}
          <Input type="email" placeholder="Email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input
            type="password"
            placeholder="Password"
            required
            minLength={mode === "signup" ? 6 : 1}
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onBlur={() => setTouched(true)}
            aria-describedby={mode === "signup" ? "pw-rules" : undefined}
          />
          {mode === "signup" && (password || touched) && (
            <div id="pw-rules" className="space-y-1.5">
              <div className="flex items-center gap-2">
                <div className="h-1 flex-1 rounded-full bg-secondary overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      passedRules <= 1 ? "bg-destructive" : passedRules === 2 ? "bg-amber-500" : "bg-primary"
                    }`}
                    style={{ width: `${(passedRules / rules.length) * 100}%` }}
                  />
                </div>
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground w-14 text-right">
                  {strengthLabel}
                </span>
              </div>
              <ul className="space-y-0.5">
                {rules.map((r) => (
                  <li key={r.label} className={`flex items-center gap-1.5 text-xs ${r.ok ? "text-primary" : "text-muted-foreground"}`}>
                    {r.ok ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                    {r.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "…" : mode === "signin" ? "Sign In" : "Create Account"}
          </Button>
        </form>
        <div className="relative text-center text-xs text-muted-foreground">
          <span className="bg-card px-2 relative z-10">or</span>
          <div className="absolute inset-x-0 top-1/2 h-px bg-border -z-0" />
        </div>
        <Button variant="outline" className="w-full" onClick={google}>Continue with Google</Button>
        <Button variant="outline" className="w-full" onClick={apple}>Continue with Apple</Button>
        <div className="text-center text-xs">
          <Link to="/" className="text-muted-foreground hover:text-foreground">← Back to studio</Link>
        </div>
      </div>
    </div>
  );
}