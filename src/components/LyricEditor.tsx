import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import type { RhymeLabel } from "@/lib/lyrics";
import { countSyllables } from "@/lib/lyrics";

export type LyricEditorHandle = {
  scrollToLine: (lineIndex: number) => void;
};

type HighlightLine = { lineIndex: number; label: RhymeLabel };

type Props = {
  value: string;
  onChange: (v: string) => void;
  onActiveWord: (w: string | null) => void;
  registerReplace: (fn: (rhyme: string) => void) => void;
  highlightLines?: HighlightLine[];
};

// Match word-like tokens including internal apostrophes/hyphens but NOT trailing punctuation.
// e.g. "don't", "rock-solid", "y'all" all match cleanly; "word." captures only "word".
const WORD_RE = /[A-Za-z](?:[A-Za-z]|['\u2019\-](?=[A-Za-z]))*/g;

const LINE_HEIGHT_PX = 28; // 14px font * 2 line-height
const PAD_TOP = 16; // p-4

const labelColor = (label: RhymeLabel): string => {
  switch (label) {
    case "A": return "var(--rhyme-a)";
    case "B": return "var(--rhyme-b)";
    case "C": return "var(--rhyme-c)";
    case "D": return "var(--rhyme-d)";
    default: return "var(--rhyme-free)";
  }
};

export const LyricEditor = forwardRef<LyricEditorHandle, Props>(function LyricEditor(
  { value, onChange, onActiveWord, registerReplace, highlightLines = [] }: Props,
  ref,
) {
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  const lineRef = useRef<HTMLDivElement | null>(null);
  const syllRef = useRef<HTMLDivElement | null>(null);
  const mirrorRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const wordRangeRef = useRef<{ start: number; end: number } | null>(null);

  useImperativeHandle(ref, () => ({
    scrollToLine: (lineIndex: number) => {
      const ta = taRef.current;
      if (!ta) return;
      ta.focus();
      const target = Math.max(0, lineIndex * LINE_HEIGHT_PX - 40);
      ta.scrollTop = target;
      // sync overlays
      if (lineRef.current) lineRef.current.scrollTop = ta.scrollTop;
      if (syllRef.current) syllRef.current.scrollTop = ta.scrollTop;
      if (mirrorRef.current) mirrorRef.current.style.transform = `translateY(${-ta.scrollTop}px)`;
      if (overlayRef.current) overlayRef.current.style.transform = `translateY(${-ta.scrollTop}px)`;
    },
  }), []);

  const lines = useMemo(() => value.split("\n"), [value]);

  // Detect a word by exact caret index in `value`.
  const detectWordAtIndex = useCallback(
    (pos: number): string | null => {
      const text = value;
      if (pos < 0 || pos > text.length) return null;
      WORD_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = WORD_RE.exec(text))) {
        const start = m.index;
        const end = start + m[0].length;
        if (pos >= start && pos <= end) {
          wordRangeRef.current = { start, end };
          return m[0].toLowerCase().replace(/\u2019/g, "'");
        }
        if (start > pos) break;
      }
      return null;
    },
    [value],
  );

  const handleSelect = () => {
    const ta = taRef.current!;
    const w = detectWordAtIndex(ta.selectionStart);
    if (w) onActiveWord(w);
  };

  useEffect(() => {
    registerReplace((rhyme: string) => {
      const ta = taRef.current;
      if (!ta) return;
      const caret = ta.selectionStart;
      const range = wordRangeRef.current;
      // Only replace if caret is strictly inside the tracked word.
      // Otherwise, insert the rhyme at the caret (with smart spacing).
      const insideWord =
        range && caret > range.start && caret < range.end;

      let start: number;
      let end: number;
      let insert = rhyme;

      const matchCase = (sample: string, target: string): string => {
        if (!sample) return target;
        const letters = sample.replace(/[^A-Za-z]/g, "");
        if (letters.length >= 2 && letters === letters.toUpperCase()) {
          return target.toUpperCase();
        }
        if (letters[0] && letters[0] === letters[0].toUpperCase()) {
          return target.charAt(0).toUpperCase() + target.slice(1).toLowerCase();
        }
        return target.toLowerCase();
      };

      if (insideWord && range) {
        start = range.start;
        end = range.end;
        insert = matchCase(value.slice(start, end), rhyme);
      } else {
        start = caret;
        end = ta.selectionEnd;
        const before = value[start - 1];
        const after = value[end];
        // Look back for the most recent word to mirror its case.
        const prev = value.slice(0, start).match(/[A-Za-z][A-Za-z'\u2019\-]*\s*$/);
        insert = matchCase(prev ? prev[0].trim() : "", rhyme);
        if (before && /\S/.test(before) && before !== "\n") insert = " " + insert;
        if (after && /\S/.test(after)) insert = insert + " ";
      }

      const next = value.slice(0, start) + insert + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        ta.focus();
        const newEnd = start + insert.length;
        ta.setSelectionRange(newEnd, newEnd);
        wordRangeRef.current = { start, end: newEnd };
        onActiveWord(rhyme.toLowerCase());
      });
    });
  }, [value, onChange, onActiveWord, registerReplace]);

  // sync scroll
  const onScroll = () => {
    const ta = taRef.current;
    if (!ta) return;
    if (lineRef.current) lineRef.current.scrollTop = ta.scrollTop;
    if (syllRef.current) syllRef.current.scrollTop = ta.scrollTop;
    if (mirrorRef.current) {
      mirrorRef.current.style.transform = `translateY(${-ta.scrollTop}px)`;
    }
    if (overlayRef.current) {
      overlayRef.current.style.transform = `translateY(${-ta.scrollTop}px)`;
    }
  };

  const highlightMap = useMemo(() => {
    const m = new Map<number, RhymeLabel>();
    highlightLines.forEach((h) => m.set(h.lineIndex, h.label));
    return m;
  }, [highlightLines]);

  return (
    <div className="relative flex bg-card border border-border rounded-lg overflow-hidden h-[480px]">
      <div
        ref={lineRef}
        className="select-none text-right py-4 pr-3 pl-4 text-muted-foreground bg-background/30 overflow-hidden"
        style={{ fontFamily: "var(--font-mono)", fontSize: 14, lineHeight: 2, minWidth: 56 }}
      >
        {lines.map((_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <div className="relative flex-1">
        {/* Highlight overlay — one row per source line, behind the textarea. */}
        <div
          ref={overlayRef}
          aria-hidden
          className="absolute inset-0 p-4 pointer-events-none"
          style={{ fontFamily: "var(--font-mono)", fontSize: 14, lineHeight: 2, overflow: "hidden" }}
        >
          {lines.map((_, i) => {
            if (!highlightMap.has(i)) {
              return <div key={i} style={{ height: LINE_HEIGHT_PX }}>&nbsp;</div>;
            }
            const label = highlightMap.get(i) ?? null;
            const color = labelColor(label);
            return (
              <div
                key={i}
                className="relative -mx-4 px-4"
                style={{
                  height: LINE_HEIGHT_PX,
                  background: `oklch(from ${color} l c h / 0.16)`,
                  borderLeft: `2px solid ${color}`,
                }}
              >
                {label && (
                  <span
                    className="absolute right-2 top-0 text-[10px] font-display uppercase tracking-widest leading-[28px]"
                    style={{ color, textShadow: `0 0 6px ${color}` }}
                  >
                    {label}
                  </span>
                )}
                &nbsp;
              </div>
            );
          })}
        </div>
        {/* Invisible mirror used solely for geometry-based word hit-testing. */}
        <div
          ref={mirrorRef}
          aria-hidden
          className="absolute inset-0 p-4 pointer-events-none whitespace-pre-wrap break-words text-transparent"
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 14,
            lineHeight: 2,
            // Match textarea wrapping behavior exactly
            overflow: "hidden",
            wordBreak: "break-word",
          }}
        >
          {value + "\u200B"}
        </div>
        <textarea
          ref={taRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onSelect={handleSelect}
          onKeyUp={handleSelect}
          onClick={handleSelect}
          onScroll={onScroll}
          spellCheck={false}
          placeholder="Spit your bars here…"
          className="relative w-full h-full bg-transparent outline-none resize-none p-4 text-foreground placeholder:text-muted-foreground"
          style={{ fontFamily: "var(--font-mono)", fontSize: 14, lineHeight: 2 }}
        />
      </div>
      {/* Per-line syllable count gutter */}
      <div
        ref={syllRef}
        className="select-none text-left py-4 pl-2 pr-3 text-muted-foreground/70 bg-background/30 overflow-hidden border-l border-border"
        style={{ fontFamily: "var(--font-mono)", fontSize: 11, lineHeight: `${LINE_HEIGHT_PX}px`, minWidth: 36 }}
        aria-hidden
      >
        {lines.map((l, i) => {
          const n = countSyllables(l);
          return <div key={i} style={{ height: LINE_HEIGHT_PX }}>{n > 0 ? n : ""}</div>;
        })}
      </div>
    </div>
  );
});
