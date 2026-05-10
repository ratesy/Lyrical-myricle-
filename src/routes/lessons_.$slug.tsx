import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Logo } from "@/components/Logo";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, CheckCircle2, XCircle, ListChecks } from "lucide-react";
import { GraffitiMic } from "@/components/GraffitiMic";
import { getLesson, lessons, type Lesson } from "@/lib/lessons-content";

export const Route = createFileRoute("/lessons_/$slug")({
  component: LessonDetail,
  loader: ({ params }) => {
    const lesson = getLesson(params.slug);
    if (!lesson) throw notFound();
    return { lesson };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.lesson.title} — Lyrical Miricals` },
          { name: "description", content: loaderData.lesson.desc },
        ]
      : [{ title: "Lesson — Lyrical Miricals" }],
  }),
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center text-foreground">
      <div className="text-center space-y-3">
        <h1 className="font-display text-4xl">Lesson not found</h1>
        <Link to="/lessons" className="text-primary underline">Back to lessons</Link>
      </div>
    </div>
  ),
  errorComponent: ({ error }) => (
    <div className="min-h-screen flex items-center justify-center text-foreground">
      <p>{error.message}</p>
    </div>
  ),
});

function LessonDetail() {
  const { lesson } = Route.useLoaderData() as { lesson: Lesson };
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const score = useMemo(() => {
    let correct = 0;
    lesson.questions.forEach((q, i) => {
      if (answers[i] === q.correctIndex) correct += 1;
    });
    return correct;
  }, [answers, lesson.questions]);

  const total = lesson.questions.length;
  const pct = total ? Math.round((score / total) * 100) : 0;
  const grade =
    pct >= 90 ? "A" : pct >= 80 ? "B" : pct >= 70 ? "C" : pct >= 60 ? "D" : "F";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card/40 backdrop-blur">
        <div className="max-w-[900px] mx-auto px-6 py-4 flex items-center justify-between">
          <Logo />
          <Link
            to="/lessons"
            className="font-display tracking-wider text-sm px-3 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary inline-flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" /> All lessons
          </Link>
        </div>
      </header>

      <main className="max-w-[900px] mx-auto px-6 py-10 space-y-10">
        <section className="space-y-3">
          <Badge variant="outline" className="font-mono text-[10px] tracking-widest uppercase">
            {lesson.level} · {lesson.duration}
          </Badge>
          <h1 className="font-display text-4xl md:text-5xl tracking-wider">{lesson.title}</h1>
          <p className="text-muted-foreground max-w-2xl">{lesson.desc}</p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button asChild size="sm">
              <a href="#quiz">
                <ListChecks className="h-4 w-4" />
                Jump to quiz ({total} questions)
              </a>
            </Button>
          </div>
        </section>

        <section className="space-y-6">
          {lesson.sections.map((s) => (
            <Card key={s.heading} className="bg-card border-border p-6 space-y-2">
              <h2 className="font-display text-2xl tracking-wider">{s.heading}</h2>
              <p className="text-muted-foreground leading-relaxed whitespace-pre-line">{s.body}</p>
            </Card>
          ))}
        </section>

        <section id="quiz" className="space-y-5 scroll-mt-20">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-3xl tracking-wider">Quiz</h2>
            <span className="text-xs uppercase tracking-widest text-muted-foreground">
              {Object.keys(answers).length}/{total} answered
            </span>
          </div>

          {lesson.questions.map((q, i) => {
            const picked = answers[i];
            const isCorrect = submitted && picked === q.correctIndex;
            const isWrong = submitted && picked != null && picked !== q.correctIndex;
            return (
              <Card key={i} className="bg-card border-border p-5 space-y-3">
                <p className="font-medium">
                  <span className="text-muted-foreground mr-2">Q{i + 1}.</span>
                  {q.prompt}
                </p>
                <div className="grid gap-2">
                  {q.options.map((opt, idx) => {
                    const selected = picked === idx;
                    const showCorrect = submitted && idx === q.correctIndex;
                    const showWrong = submitted && selected && idx !== q.correctIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((a) => ({ ...a, [i]: idx }))}
                        className={[
                          "text-left px-3 py-2 rounded-md border transition-colors",
                          showCorrect
                            ? "border-primary bg-primary/15 text-foreground"
                            : showWrong
                              ? "border-destructive bg-destructive/15 text-foreground"
                              : selected
                                ? "border-primary bg-primary/10"
                                : "border-border hover:border-primary/60 hover:bg-secondary",
                        ].join(" ")}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {submitted && (
                  <div
                    className={`flex items-start gap-2 text-sm rounded-md p-3 ${
                      isCorrect
                        ? "bg-primary/10 text-foreground"
                        : "bg-destructive/10 text-foreground"
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 mt-0.5 text-destructive shrink-0" />
                    )}
                    <div className="space-y-1">
                      <p>
                        <strong className="font-display tracking-wider mr-1">
                          {isCorrect ? "Correct." : isWrong ? "Not quite." : "Skipped."}
                        </strong>
                        {q.explanation}
                      </p>
                      {!isCorrect && (
                        <p className="text-xs text-muted-foreground">
                          Correct answer:{" "}
                          <span className="text-foreground font-medium">
                            {q.options[q.correctIndex]}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}

          {!submitted ? (
            <Button
              size="lg"
              onClick={() => setSubmitted(true)}
              disabled={Object.keys(answers).length < total}
              className="w-full md:w-auto"
            >
              Submit & grade
            </Button>
          ) : (
            <Card className="bg-card border-border p-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-widest text-muted-foreground">Your grade</p>
                  <p className="font-display text-5xl tracking-wider text-primary">{grade}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs uppercase tracking-widest text-muted-foreground">Score</p>
                  <p className="font-display text-3xl tracking-wider">
                    {score}/{total}
                  </p>
                </div>
              </div>
              <Progress value={pct} />
              <div className="flex flex-wrap gap-2 pt-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setAnswers({});
                    setSubmitted(false);
                  }}
                >
                  Retake quiz
                </Button>
                <Button asChild>
                  <Link to="/lessons">Back to lessons</Link>
                </Button>
              </div>
            </Card>
          )}
        </section>

        <section className="pt-4 border-t border-border">
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-3">
            Keep going
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {lessons
              .filter((l) => l.slug !== lesson.slug)
              .slice(0, 2)
              .map((l) => (
                <Link
                  key={l.slug}
                  to="/lessons/$slug"
                  params={{ slug: l.slug }}
                  className="block"
                >
                  <Card className="bg-card border-border p-4 hover:border-primary/60 transition-colors">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      {l.level} · {l.duration}
                    </p>
                    <p className="font-display text-xl tracking-wider mt-1">{l.title}</p>
                  </Card>
                </Link>
              ))}
          </div>
        </section>
      </main>
      <GraffitiMic />
    </div>
  );
}