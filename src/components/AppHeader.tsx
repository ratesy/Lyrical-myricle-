import { Link, useNavigate } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { LogOut } from "lucide-react";

const items = [
  { label: "Studio", to: "/" as const },
  { label: "Library", to: "/library" as const },
  { label: "Community", to: "/community" as const },
  { label: "Chat", to: "/chat" as const },
  { label: "Lessons", to: "/lessons" as const },
  { label: "Profile", to: "/profile" as const },
  { label: "Settings", to: "/settings" as const },
];

export function AppHeader() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="border-b border-border bg-card/40 backdrop-blur">
      <div className="max-w-[1400px] mx-auto px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
        <Link to="/"><Logo /></Link>
        <nav className="flex items-center gap-1 flex-wrap">
          {items.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              activeOptions={{ exact: true }}
              className="font-display tracking-wider text-base px-3 py-1.5 rounded-md transition-colors text-muted-foreground hover:text-foreground hover:bg-secondary data-[status=active]:bg-primary data-[status=active]:text-primary-foreground"
            >
              {item.label}
            </Link>
          ))}
          {user ? (
            <button
              onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/" }); }}
              className="ml-2 inline-flex items-center gap-1 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground px-2 py-1.5"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" /> Out
            </button>
          ) : (
            <Link to="/auth" className="ml-2 px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs uppercase tracking-widest">
              Sign In
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}