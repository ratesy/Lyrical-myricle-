import { Crown } from "lucide-react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`font-display text-3xl tracking-wider flex items-center gap-2 ${className}`}>
      <Crown className="h-7 w-7 text-primary" />
      <span className="text-foreground">LYRICAL MIRICAL </span>
      <span className="text-primary">STUDIOS</span>
    </div>
  );
}
