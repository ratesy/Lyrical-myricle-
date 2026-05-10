// External store for vocal takes + recorder settings, plus a Web Audio
// recording engine. Shared by the floating recorder panel and BeatPlayer.
import { useSyncExternalStore } from "react";

export type Take = {
  id: string;
  name: string;
  url: string;
  peaks: number[];
  duration: number;
  createdAt: number;
  startOffset: number; // beat time (s) when recording started
  sampleInterval: number; // seconds per peak
};

export type RecorderSettings = {
  inputDeviceId: string | null;
  outputDeviceId: string | null;
  inputGain: number;       // 0..2 (1 = unity)
  monitor: boolean;
  monitorAck: boolean;     // headphones warning acknowledged
  bpm: number;
  countInBars: 0 | 1 | 2;
  punchIn: boolean;        // record only inside the beat loop region
  autoArm: boolean;        // start beat playback when recording starts
};

type State = {
  recording: boolean;
  takes: Take[];
  activeTakeId: string | null;
  livePeaks: number[];
  beatTime: number;
  beatDuration: number;
  recordStartOffset: number; // beat time when current recording started
  sampleInterval: number;
  settings: RecorderSettings;
};

const SETTINGS_KEY = "lm_recorder_settings_v1";
const defaultSettings: RecorderSettings = {
  inputDeviceId: null,
  outputDeviceId: null,
  inputGain: 1,
  monitor: false,
  monitorAck: false,
  bpm: 90,
  countInBars: 0,
  punchIn: false,
  autoArm: false,
};
function loadSettings(): RecorderSettings {
  if (typeof window === "undefined") return defaultSettings;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaultSettings;
    return { ...defaultSettings, ...JSON.parse(raw) };
  } catch { return defaultSettings; }
}
function persistSettings(s: RecorderSettings) {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* noop */ }
}

let state: State = {
  recording: false, takes: [], activeTakeId: null, livePeaks: [],
  beatTime: 0, beatDuration: 0,
  recordStartOffset: 0, sampleInterval: 0.05,
  settings: loadSettings(),
};
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function uid() { return Math.random().toString(36).slice(2, 10); }

export const vocalStore = {
  get: () => state,
  subscribe: (l: () => void) => { listeners.add(l); return () => listeners.delete(l); },
  setRecording: (recording: boolean) =>
    set({
      recording,
      livePeaks: recording ? [] : state.livePeaks,
      recordStartOffset: recording ? state.beatTime : state.recordStartOffset,
    }),
  pushLivePeak: (v: number) => {
    const max = 240;
    const next = state.livePeaks.length >= max ? state.livePeaks.slice(1) : state.livePeaks.slice();
    next.push(v);
    set({ livePeaks: next });
  },
  clearLivePeaks: () => set({ livePeaks: [] }),
  setBeat: (currentTime: number, duration: number) => {
    if (state.beatTime === currentTime && state.beatDuration === duration) return;
    set({ beatTime: currentTime, beatDuration: duration });
  },
  addTake: (t: Omit<Take, "id" | "name"> & { name?: string }) => {
    const id = uid();
    const take: Take = {
      id,
      name: t.name ?? `Take ${state.takes.length + 1}`,
      url: t.url,
      peaks: t.peaks,
      duration: t.duration,
      createdAt: t.createdAt,
      startOffset: t.startOffset,
      sampleInterval: t.sampleInterval,
    };
    set({ takes: [...state.takes, take], activeTakeId: id });
    return id;
  },
  setActiveTake: (id: string | null) => set({ activeTakeId: id }),
  renameTake: (id: string, name: string) =>
    set({ takes: state.takes.map((t) => t.id === id ? { ...t, name } : t) }),
  removeTake: (id: string) => {
    const t = state.takes.find((x) => x.id === id);
    if (t?.url) URL.revokeObjectURL(t.url);
    const takes = state.takes.filter((x) => x.id !== id);
    set({ takes, activeTakeId: state.activeTakeId === id ? (takes[takes.length - 1]?.id ?? null) : state.activeTakeId });
  },
  clearTakes: () => {
    state.takes.forEach((t) => { try { URL.revokeObjectURL(t.url); } catch { /* */ } });
    set({ takes: [], activeTakeId: null });
  },
  // Back-compat helper used by older call sites.
  setTake: (take: (Omit<Take, "id" | "name"> & { name?: string }) | null) => {
    if (!take) { vocalStore.clearTakes(); return; }
    vocalStore.addTake(take);
  },
  updateSettings: (patch: Partial<RecorderSettings>) => {
    const next = { ...state.settings, ...patch };
    persistSettings(next);
    set({ settings: next });
  },
};

export function getActiveTake(s: State = state): Take | null {
  return s.takes.find((t) => t.id === s.activeTakeId) ?? s.takes[s.takes.length - 1] ?? null;
}

export function useVocalState() {
  return useSyncExternalStore(vocalStore.subscribe, vocalStore.get, vocalStore.get);
}

export async function computePeaks(blob: Blob, samples = 240): Promise<{ peaks: number[]; duration: number }> {
  const arr = await blob.arrayBuffer();
  const Ctx = (window.AudioContext || (window as any).webkitAudioContext);
  const ctx = new Ctx();
  try {
    const buf = await ctx.decodeAudioData(arr);
    const data = buf.getChannelData(0);
    const block = Math.max(1, Math.floor(data.length / samples));
    const out: number[] = [];
    for (let i = 0; i < samples; i++) {
      let sum = 0;
      for (let j = 0; j < block; j++) sum += Math.abs(data[i * block + j] || 0);
      out.push(sum / block);
    }
    const max = Math.max(...out, 0.0001);
    return { peaks: out.map((v) => v / max), duration: buf.duration };
  } finally {
    ctx.close();
  }
}

/* ------------------------------------------------------------------ */
/* Recorder engine                                                     */
/* ------------------------------------------------------------------ */

export type EngineLevels = { peak: number; rms: number; clip: boolean };

export type RecorderEngine = {
  start: () => Promise<void>;
  stop: () => Promise<Blob | null>;
  pause: () => void;
  resume: () => void;
  setInputGain: (v: number) => void;
  setMonitor: (on: boolean) => void;
  subscribeLevels: (cb: (l: EngineLevels) => void) => () => void;
  playClick: (when: number) => void;
  context: AudioContext;
  destroy: () => void;
};

export async function createRecorderEngine(opts: {
  inputDeviceId: string | null;
  inputGain: number;
  monitor: boolean;
}): Promise<RecorderEngine> {
  const Ctx = (window.AudioContext || (window as any).webkitAudioContext);
  const context: AudioContext = new Ctx({ latencyHint: "interactive" });
  if (context.state === "suspended") await context.resume();

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: opts.inputDeviceId ? { exact: opts.inputDeviceId } : undefined,
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    },
  });

  const source = context.createMediaStreamSource(stream);
  const inputGain = context.createGain();
  inputGain.gain.value = opts.inputGain;
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  const monitorGain = context.createGain();
  monitorGain.gain.value = opts.monitor ? 1 : 0;
  const dest = context.createMediaStreamDestination();

  source.connect(inputGain);
  inputGain.connect(analyser);
  inputGain.connect(dest);
  inputGain.connect(monitorGain);
  monitorGain.connect(context.destination);

  // Pick a supported recorder mime
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  const mime = candidates.find((m) => (window as any).MediaRecorder?.isTypeSupported?.(m)) || "";
  const mr = new MediaRecorder(dest.stream, mime ? { mimeType: mime } : undefined);
  const chunks: Blob[] = [];
  mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  let stopResolve: ((b: Blob | null) => void) | null = null;
  mr.onstop = () => {
    const b = chunks.length ? new Blob(chunks, { type: mr.mimeType || "audio/webm" }) : null;
    chunks.length = 0;
    stopResolve?.(b); stopResolve = null;
  };

  // Level meter loop
  const buf = new Uint8Array(analyser.fftSize);
  const subs = new Set<(l: EngineLevels) => void>();
  let raf = 0;
  let clipUntil = 0;
  const tick = () => {
    analyser.getByteTimeDomainData(buf);
    let peak = 0, sumSq = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      const a = Math.abs(v);
      if (a > peak) peak = a;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / buf.length);
    const now = performance.now();
    if (peak >= 0.99) clipUntil = now + 800;
    const levels: EngineLevels = { peak, rms, clip: now < clipUntil };
    subs.forEach((cb) => cb(levels));
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return {
    context,
    start: async () => {
      chunks.length = 0;
      mr.start(100);
    },
    stop: () =>
      new Promise<Blob | null>((resolve) => {
        if (mr.state === "inactive") { resolve(null); return; }
        stopResolve = resolve;
        mr.stop();
      }),
    pause: () => { if (mr.state === "recording") mr.pause(); },
    resume: () => { if (mr.state === "paused") mr.resume(); },
    setInputGain: (v: number) => { inputGain.gain.value = v; },
    setMonitor: (on: boolean) => { monitorGain.gain.value = on ? 1 : 0; },
    subscribeLevels: (cb) => { subs.add(cb); return () => { subs.delete(cb); }; },
    playClick: (when: number) => {
      const o = context.createOscillator();
      const g = context.createGain();
      o.frequency.value = 1200;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.4, when + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.08);
      o.connect(g); g.connect(context.destination);
      o.start(when); o.stop(when + 0.1);
    },
    destroy: () => {
      cancelAnimationFrame(raf);
      subs.clear();
      try { if (mr.state !== "inactive") mr.stop(); } catch { /* */ }
      stream.getTracks().forEach((t) => t.stop());
      context.close().catch(() => {});
    },
  };
}