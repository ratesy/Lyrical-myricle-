import { useEffect, useMemo, useRef, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { BookOpen, Loader2, Plus } from "lucide-react";
import {
  define,
  filterBySyllables,
  lookup,
  type DatamuseWord,
  type RelatedRel,
  type RhymeRel,
} from "@/lib/datamuse";
import { countSyllables } from "@/lib/lyrics";

type SyllableBucket = "any" | "1" | "2" | "3+";

const RHYME_SECTIONS: { rel: RhymeRel; label: string }[] = [
  { rel: "rel_rhy", label: "Perfect Rhymes" },
  { rel: "rel_nry", label: "Near Rhymes" },
  { rel: "sl", label: "Sounds Like" },
  { rel: "rel_hom", label: "Homophones" },
  { rel: "rel_cns", label: "Consonant Rhymes" },
];

const RELATED_SECTIONS: { rel: RelatedRel; label: string }[] = [
  { rel: "rel_syn", label: "Synonyms" },
  { rel: "rel_ant", label: "Antonyms" },
  { rel: "rel_trg", label: "Triggers" },
  { rel: "ml", label: "Means Like" },
];

export function RhymePanel({ word, onPick }: { word: string | null; onPick: (rhyme: string) => void }) {
  const [debounced, setDebounced] = useState<string | null>(null);
  const [syl, setSyl] = useState<SyllableBucket>("any");
  const [results, setResults] = useState<Record<string, DatamuseWord[]>>({});
  const [loading, setLoading] = useState(false);

  // Debounce the active word (300ms) so cursor jitter doesn't spam Datamuse.
  useEffect(() => {
    const h = setTimeout(() => setDebounced(word), 300);
    return () => clearTimeout(h);
  }, [word]);

  // Fetch all rhyme + related sections for the debounced word.
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    abortRef.current?.abort();
    if (!debounced) {
      setResults({});
      return;
    }
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    const all = [...RHYME_SECTIONS, ...RELATED_SECTIONS];
    Promise.all(
      all.map((s) =>
        lookup(s.rel, debounced, { signal: ctrl.signal })
          .then((r) => [s.rel, r] as const)
          .catch(() => [s.rel, []] as const),
      ),
    )
      .then((entries) => {
        if (ctrl.signal.aborted) return;
        setResults(Object.fromEntries(entries));
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [debounced]);

  const filtered = useMemo(() => {
    const out: Record<string, DatamuseWord[]> = {};
    for (const k of Object.keys(results)) {
      out[k] = filterBySyllables(results[k] ?? [], syl, countSyllables);
    }
    return out;
  }, [results, syl]);

  const Section = ({ label, rel }: { label: string; rel: string }) => {
    const items = filtered[rel] ?? [];
    return (
      <div className="mb-5">
        <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">{label}</div>
        {items.length === 0 ? (
          <div className="text-xs text-muted-foreground/70">No results</div>
        ) : (
          <div className="flex flex-wrap gap-1.5 justify-end">
            {items.map((w) => <Chip key={w.word} w={w} onPick={onPick} />)}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-card border border-border rounded-lg p-4 h-full overflow-y-auto">
      <div className="font-display text-2xl tracking-wider mb-1">RHYME DICTIONARY</div>
      <div className="text-xs text-muted-foreground mb-3">
        {word ? <>Looking up <span className="text-primary">"{word}"</span></> : "Hover your cursor over a word to find rhymes"}
      </div>

      <div className="flex items-center gap-1 mb-3 text-[10px] uppercase tracking-widest">
        <span className="text-muted-foreground mr-1">Syllables</span>
        {(["any", "1", "2", "3+"] as SyllableBucket[]).map((b) => (
          <button
            key={b}
            onClick={() => setSyl(b)}
            className={`px-2 py-1 rounded border ${
              syl === b ? "bg-primary text-primary-foreground border-primary" : "bg-secondary border-border hover:border-primary"
            }`}
          >
            {b}
          </button>
        ))}
      </div>

      {loading && <div className="text-xs text-muted-foreground inline-flex items-center gap-1 mb-2"><Loader2 className="h-3 w-3 animate-spin" /> Loading…</div>}

      {debounced && (
        <Tabs defaultValue="rhymes">
          <TabsList className="w-full">
            <TabsTrigger value="rhymes" className="flex-1">Rhymes</TabsTrigger>
            <TabsTrigger value="related" className="flex-1">Related</TabsTrigger>
          </TabsList>
          <TabsContent value="rhymes" className="mt-3">
            {RHYME_SECTIONS.map((s) => <Section key={s.rel} label={s.label} rel={s.rel} />)}
          </TabsContent>
          <TabsContent value="related" className="mt-3">
            {RELATED_SECTIONS.map((s) => <Section key={s.rel} label={s.label} rel={s.rel} />)}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function Chip({ w, onPick }: { w: DatamuseWord; onPick: (word: string) => void }) {
  const [open, setOpen] = useState(false);
  const [defs, setDefs] = useState<string[] | null>(null);
  const [defLoading, setDefLoading] = useState(false);

  const loadDefs = async () => {
    if (defs) return;
    setDefLoading(true);
    try {
      const j = await define(w.word);
      setDefs(j?.[0]?.defs ?? []);
    } catch {
      setDefs([]);
    } finally {
      setDefLoading(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) loadDefs(); }}>
      <PopoverTrigger asChild>
        <button
          onDoubleClick={(e) => { e.preventDefault(); e.stopPropagation(); onPick(w.word); }}
          title="Click for definition · Double-click to insert"
          className="px-2.5 py-1 rounded-full bg-secondary hover:bg-primary hover:text-primary-foreground transition-colors text-xs border border-border lowercase"
        >
          {w.word}
        </button>
      </PopoverTrigger>
      <PopoverContent side="left" align="start" className="w-72 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="font-display text-xl tracking-wider">{w.word}</div>
          <button
            onClick={() => { onPick(w.word); setOpen(false); }}
            className="text-[10px] uppercase tracking-widest px-2 py-1 rounded-md bg-primary text-primary-foreground hover:opacity-90 inline-flex items-center gap-1"
          >
            <Plus className="h-3 w-3" /> Insert
          </button>
        </div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1">
          <BookOpen className="h-3 w-3" /> Definitions
        </div>
        {defLoading && (
          <div className="text-xs text-muted-foreground inline-flex items-center gap-1">
            <Loader2 className="h-3 w-3 animate-spin" /> Loading…
          </div>
        )}
        {!defLoading && defs && defs.length === 0 && (
          <div className="text-xs text-muted-foreground/70">No definition found.</div>
        )}
        {!defLoading && defs && defs.length > 0 && (
          <ul className="space-y-1.5 text-xs leading-relaxed">
            {defs.map((d, i) => {
              const [pos, ...rest] = d.split("\t");
              return (
                <li key={i}>
                  <span className="text-primary mr-1.5 italic">{pos}.</span>
                  {rest.join(" ")}
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
