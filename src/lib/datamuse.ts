// Lightweight Datamuse client with in-memory LRU cache + abortable fetches.
// All Studio rhyme/related lookups go through here.

const BASE = "https://api.datamuse.com/words";
const MAX_CACHE = 200;
const cache = new Map<string, unknown>();

function cacheGet<T>(key: string): T | undefined {
  if (!cache.has(key)) return undefined;
  const v = cache.get(key) as T;
  // refresh LRU order
  cache.delete(key);
  cache.set(key, v);
  return v;
}

function cacheSet<T>(key: string, value: T) {
  cache.set(key, value);
  if (cache.size > MAX_CACHE) {
    const first = cache.keys().next().value;
    if (first !== undefined) cache.delete(first);
  }
}

export type DatamuseWord = { word: string; score?: number; numSyllables?: number; defs?: string[] };

async function get<T>(qs: string, signal?: AbortSignal): Promise<T> {
  const url = `${BASE}?${qs}`;
  const cached = cacheGet<T>(url);
  if (cached) return cached;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Datamuse ${res.status}`);
  const json = (await res.json()) as T;
  cacheSet(url, json);
  return json;
}

export type RhymeRel = "rel_rhy" | "rel_nry" | "sl" | "rel_hom" | "rel_cns";
export type RelatedRel = "rel_syn" | "rel_ant" | "rel_trg" | "ml";

export function lookup(
  rel: RhymeRel | RelatedRel,
  word: string,
  opts: { max?: number; signal?: AbortSignal } = {},
): Promise<DatamuseWord[]> {
  const max = opts.max ?? 60;
  const qs = `${rel}=${encodeURIComponent(word)}&md=s&max=${max}`;
  return get<DatamuseWord[]>(qs, opts.signal);
}

export function define(word: string, signal?: AbortSignal): Promise<DatamuseWord[]> {
  const qs = `sp=${encodeURIComponent(word)}&md=d&max=1`;
  return get<DatamuseWord[]>(qs, signal);
}

/** Simple debounce hook helper (returns a stable wrapper). */
export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | null = null;
  return (...args: A) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

/** Filter results by syllable bucket: "any" | "1" | "2" | "3+". */
export function filterBySyllables(words: DatamuseWord[], bucket: "any" | "1" | "2" | "3+", fallback: (w: string) => number): DatamuseWord[] {
  if (bucket === "any") return words;
  return words.filter((w) => {
    const n = w.numSyllables ?? fallback(w.word);
    if (bucket === "3+") return n >= 3;
    return n === Number(bucket);
  });
}