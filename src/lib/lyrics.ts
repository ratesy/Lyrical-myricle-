// Get last word of a line (lowercased, stripped)
const lastWord = (line: string) => {
  const m = line.trim().toLowerCase().match(/[a-z']+(?=[^a-z']*$)/i);
  return m ? m[0] : "";
};

// Simple rhyme key: last 2-3 letters, vowel onset
const rhymeKey = (w: string) => {
  if (!w) return "";
  const tail = w.slice(-3);
  return tail;
};

export function countWords(text: string) {
  const m = text.trim().match(/\b[\w']+\b/g);
  return m ? m.length : 0;
}

export function countBars(text: string) {
  return text.split("\n").filter((l) => l.trim().length > 0).length;
}

// Heuristic English syllable counter — vowel groups with silent-e adjustments.
export function countSyllables(line: string): number {
  const words = line.toLowerCase().match(/[a-z']+/g);
  if (!words) return 0;
  let total = 0;
  for (const w of words) {
    if (w.length <= 3) { total += 1; continue; }
    let s = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
    s = s.replace(/^y/, "");
    const groups = s.match(/[aeiouy]{1,2}/g);
    total += Math.max(1, groups ? groups.length : 1);
  }
  return total;
}

export function countSyllablesTotal(text: string): number {
  return text.split("\n").reduce((sum, l) => sum + countSyllables(l), 0);
}

export function detectRhymeScheme(text: string): string {
  const lines = text.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 2) return "FREE";
  const block = lines.slice(-4);
  if (block.length < 4) return "FREE";
  const keys = block.map((l) => rhymeKey(lastWord(l)));
  if (!keys.every(Boolean)) return "FREE";

  const labels: string[] = [];
  const map: Record<string, string> = {};
  let next = 65;
  for (const k of keys) {
    if (!map[k]) map[k] = String.fromCharCode(next++);
    labels.push(map[k]);
  }
  const scheme = labels.join("");
  if (["AABB", "ABAB", "ABCB", "ABBA"].includes(scheme)) return scheme;
  return "FREE";
}

export type RhymeLabel = "A" | "B" | "C" | "D" | null;
export type RhymeAnalysis = {
  scheme: string;
  lines: { lineIndex: number; label: RhymeLabel }[];
};

/**
 * Returns the scheme plus the original-line indices of the last up-to-4
 * non-empty lines used for detection, each tagged with its A/B/C label
 * (or null when the scheme is FREE / cannot be classified).
 */
export function analyzeRhymeScheme(text: string): RhymeAnalysis {
  const raw = text.split("\n");
  const indexed = raw
    .map((line, lineIndex) => ({ line, lineIndex }))
    .filter((x) => x.line.trim().length > 0);
  const block = indexed.slice(-4);

  // Compute scheme using the same rules as detectRhymeScheme.
  let scheme = "FREE";
  let labels: (RhymeLabel)[] = block.map(() => null);
  if (block.length === 4) {
    const keys = block.map((b) => rhymeKey(lastWord(b.line)));
    if (keys.every(Boolean)) {
      const map: Record<string, string> = {};
      let next = 65;
      const computed: string[] = [];
      for (const k of keys) {
        if (!map[k]) map[k] = String.fromCharCode(next++);
        computed.push(map[k]);
      }
      const joined = computed.join("");
      if (["AABB", "ABAB", "ABCB", "ABBA"].includes(joined)) {
        scheme = joined;
        labels = computed as RhymeLabel[];
      }
    }
  }

  return {
    scheme,
    lines: block.map((b, i) => ({ lineIndex: b.lineIndex, label: labels[i] ?? null })),
  };
}
