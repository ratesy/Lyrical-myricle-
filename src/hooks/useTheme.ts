import { useEffect, useState } from "react";

export type Theme = "dark" | "light" | "neon" | "system";
const KEY = "lm_theme";

function applyTheme(t: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.remove("dark", "light", "neon");
  let resolved: Exclude<Theme, "system"> = "dark";
  if (t === "system") {
    resolved = window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
  } else {
    resolved = t;
  }
  root.classList.add(resolved);
}

export function initTheme() {
  if (typeof window === "undefined") return;
  const stored = (localStorage.getItem(KEY) as Theme | null) ?? "dark";
  applyTheme(stored);
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() =>
    (typeof window !== "undefined" && (localStorage.getItem(KEY) as Theme | null)) || "dark"
  );
  useEffect(() => {
    applyTheme(theme);
    try { localStorage.setItem(KEY, theme); } catch { /* */ }
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => applyTheme("system");
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [theme]);
  return [theme, setTheme];
}