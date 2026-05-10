import { createFileRoute, Link } from "@tanstack/react-router";
import { Logo } from "@/components/Logo";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, BookOpen, Mic, Music, Sparkles, Target, Zap } from "lucide-react";
import { BeatPlayer } from "@/components/BeatPlayer";
import { GraffitiMic } from "@/components/GraffitiMic";
import { lessons as lessonContent } from "@/lib/lessons-content";

export const Route = createFileRoute("/lessons")({
  component: LessonsPage,
  head: () => ({
    meta: [
      { title: "Lyrical Miricals — Lessons" },
      { name: "description", content: "Bite-sized lessons for rappers and poets: rhyme schemes, flow, wordplay, and more." },
    ],
  }),
});

const slugIcons: Record<string, typeof Music> = {
  "rhyme-schemes-101": Music,
  "finding-the-pocket": Zap,
  "multisyllabic-rhymes": Sparkles,
  "internal-rhymes": Target,
  "flow-switching": Mic,
  "storytelling-16-bars": BookOpen,
};
const lessons = lessonContent.map((l) => ({ ...l, icon: slugIcons[l.slug] ?? BookOpen }));

const navItems = [
  { label: "Studio", to: "/" as const },
  { label: "Lessons", to: "/lessons" as const },
];

function LessonsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/40 backdrop-blur">
        <div className="max-w-[1400px] mx-auto px-6 py-4 flex items-center justify-between">
          <Logo />
          <nav className="flex items-center gap-1">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                activeOptions={{ exact: true }}
                className="font-display tracking-wider text-lg px-4 py-1.5 rounded-md transition-colors text-muted-foreground hover:text-foreground hover:bg-secondary data-[status=active]:bg-primary data-[status=active]:text-primary-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-6 py-10 space-y-10">
        <BeatPlayer />

        <section className="space-y-3">
          <Badge variant="outline" className="font-mono text-[10px] tracking-widest uppercase">
            Lessons
          </Badge>
          <h1 className="font-display text-5xl md:text-6xl tracking-wider">
            Sharpen your <span className="text-primary">craft</span>.
          </h1>
          <p className="text-muted-foreground max-w-2xl">
            Short, focused lessons on rhyme, flow, and wordplay. Read one, then jump back into the Studio and apply it to your next bar.
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {lessons.map((l) => (
            <Link
              key={l.slug}
              to="/lessons/$slug"
              params={{ slug: l.slug }}
              className="block"
            >
              <Card className="bg-card border-border p-5 space-y-4 hover:border-primary/60 transition-colors cursor-pointer group h-full">
                <div className="flex items-start justify-between">
                  <div className="h-10 w-10 rounded-md bg-primary/15 text-primary flex items-center justify-center group-hover:bg-primary/25 transition-colors">
                    <l.icon className="h-5 w-5" />
                  </div>
                  <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                    {l.level} · {l.duration}
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="font-display text-2xl tracking-wider">{l.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{l.desc}</p>
                </div>
                <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-primary pt-1 group-hover:gap-3 transition-all">
                  Read & quiz <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Card>
            </Link>
          ))}
        </section>
      </main>
      <GraffitiMic />
    </div>
  );
}