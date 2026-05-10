import { useEffect, useMemo, useRef, useState } from "react";
import { Upload, Play, Pause, Volume2, Repeat, X, Magnet, SkipBack, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useVocalState, vocalStore, getActiveTake } from "@/lib/vocalRecorder";
import { useBlockWindowFileDrops } from "@/hooks/useBlockWindowFileDrops";
import { globalPlayer } from "@/hooks/useGlobalPlayer";

export function BeatPlayer() {
  const state = useVocalState();
  const { recording, livePeaks } = state;
  const take = getActiveTake(state);
  useBlockWindowFileDrops();
  const [dropOver, setDropOver] = useState(false);
  const dropDepth = useRef(0);
  const vocalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vocalAudioRef = useRef<HTMLAudioElement | null>(null);
  const [vocalPlaying, setVocalPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [loop, setLoop] = useState<{ start: number; end: number } | null>(null);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const dragRef = useRef<{ startX: number; startTime: number } | null>(null);
  // Refs to capture latest playback state for the unmount handoff to NowPlayingBar.
  const playingRef = useRef(false);
  const timeRef = useRef(0);
  const srcRef = useRef<string | null>(null);
  const nameRef = useRef<string | null>(null);
  useEffect(() => { playingRef.current = playing; }, [playing]);
  useEffect(() => { timeRef.current = time; }, [time]);
  useEffect(() => { srcRef.current = src; }, [src]);
  useEffect(() => { nameRef.current = fileName; }, [fileName]);

  // When the studio unmounts (route change), hand off live playback to the
  // global player so NowPlayingBar keeps the song going across pages.
  useEffect(() => {
    return () => {
      if (!srcRef.current) return;
      const studioSrc = srcRef.current;
      const studioName = nameRef.current ?? "Beat";
      const startAt = timeRef.current;
      const wasPlaying = playingRef.current;
      try { audioRef.current?.pause(); } catch { /* noop */ }
      globalPlayer.play({ id: `studio:${studioSrc}`, title: studioName, src: studioSrc });
      if (!wasPlaying) {
        // User had the beat loaded but paused — keep it loaded in the mini bar, paused.
        setTimeout(() => globalPlayer.pause(), 0);
      }
      // Seek once metadata is ready.
      const trySeek = (attempts = 0) => {
        const st = globalPlayer.getState();
        if (st.duration > 0) {
          globalPlayer.seek(startAt);
        } else if (attempts < 20) {
          setTimeout(() => trySeek(attempts + 1), 100);
        }
      };
      trySeek();
    };
  }, []);
  // Detect onsets (transients) from peak data — used to snap loop edges to beats.
  const onsets = useMemo<number[]>(() => {
    if (!peaks.length || !duration) return [];
    const sec = duration / peaks.length;
    // Spectral-flux-ish: positive deltas above a moving threshold.
    const flux = peaks.map((v, i) => Math.max(0, v - (peaks[i - 1] ?? v)));
    const win = 8;
    const out: number[] = [];
    let lastIdx = -Infinity;
    for (let i = 1; i < flux.length - 1; i++) {
      let sum = 0;
      let count = 0;
      for (let j = Math.max(0, i - win); j <= Math.min(flux.length - 1, i + win); j++) {
        sum += flux[j];
        count++;
      }
      const local = (sum / count) * 1.6 + 0.04;
      if (
        flux[i] > local &&
        flux[i] >= flux[i - 1] &&
        flux[i] >= flux[i + 1] &&
        i - lastIdx > 3
      ) {
        out.push(i * sec);
        lastIdx = i;
      }
    }
    return out;
  }, [peaks, duration]);

  const snapTime = (t: number): number => {
    if (!snapEnabled || !duration) return t;
    if (!onsets.length) return t;
    const tol = Math.max(0.06, duration * 0.02);
    let best = t;
    let bestD = tol;
    for (const c of onsets) {
      const d = Math.abs(c - t);
      if (d < bestD) { bestD = d; best = c; }
      if (c - t > tol) break;
    }
    return best;
  };


  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await loadBeatFromBlob(file, file.name);
  };

  const acceptAudio = (f: File) =>
    f.type.startsWith("audio/") || /\.(mp3|wav|m4a|aac|ogg)$/i.test(f.name);

  const onDropZone = async (e: React.DragEvent) => {
    e.preventDefault();
    dropDepth.current = 0;
    setDropOver(false);
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (!acceptAudio(f)) return;
    await loadBeatFromBlob(f, f.name);
  };

  const loadBeatFromBlob = async (blob: Blob, name: string) => {
    setFileName(name);
    const url = URL.createObjectURL(blob);
    setSrc(url);
    try {
      const arr = await blob.arrayBuffer();
      const Ctx = (window.AudioContext || (window as any).webkitAudioContext);
      const ctx = new Ctx();
      const buf = await ctx.decodeAudioData(arr);
      const data = buf.getChannelData(0);
      const samples = 240;
      const block = Math.floor(data.length / samples);
      const out: number[] = [];
      for (let i = 0; i < samples; i++) {
        let sum = 0;
        for (let j = 0; j < block; j++) sum += Math.abs(data[i * block + j] || 0);
        out.push(sum / block);
      }
      const max = Math.max(...out, 0.0001);
      setPeaks(out.map((v) => v / max));
      ctx.close();
    } catch (err) {
      console.error(err);
      setPeaks([]);
    }
  };

  // Listen for cross-page beat-load events (e.g. from the Library page)
  useEffect(() => {
    const onLoad = async (e: Event) => {
      const detail = (e as CustomEvent<{ url: string; name: string }>).detail;
      if (!detail?.url) return;
      try {
        const res = await fetch(detail.url);
        const blob = await res.blob();
        await loadBeatFromBlob(blob, detail.name || "Beat");
      } catch (err) {
        console.error(err);
      }
    };
    window.addEventListener("lm:load-beat", onLoad as EventListener);
    return () => window.removeEventListener("lm:load-beat", onLoad as EventListener);
  }, []);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => {
      setTime(a.currentTime);
      vocalStore.setBeat(a.currentTime, a.duration || 0);
      if (loop && loopEnabled && a.currentTime >= loop.end) {
        a.currentTime = loop.start;
      }
    };
    const onDur = () => { setDuration(a.duration || 0); vocalStore.setBeat(a.currentTime, a.duration || 0); };
    const onEnd = () => setPlaying(false);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onDur);
    a.addEventListener("ended", onEnd);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onDur);
      a.removeEventListener("ended", onEnd);
    };
  }, [src, loop, loopEnabled]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // Apply output device (setSinkId) when settings change
  useEffect(() => {
    const apply = (deviceId: string) => {
      const a = audioRef.current as any;
      if (a?.setSinkId) a.setSinkId(deviceId).catch(() => {});
    };
    const onOut = (e: Event) => {
      const id = (e as CustomEvent<{ deviceId: string }>).detail?.deviceId;
      if (typeof id === "string") apply(id);
    };
    window.addEventListener("lm:output-device", onOut as EventListener);
    return () => window.removeEventListener("lm:output-device", onOut as EventListener);
  }, [src]);

  // External "play beat" trigger from recorder (auto-arm)
  useEffect(() => {
    const onPlay = () => { const a = audioRef.current; if (a && src) { a.play(); setPlaying(true); } };
    window.addEventListener("lm:beat-play", onPlay);
    return () => window.removeEventListener("lm:beat-play", onPlay);
  }, [src]);

  // Expose loop end so recorder punch-in can read it
  useEffect(() => {
    (window as any).__lmLoopEnd = loop?.end ?? null;
  }, [loop]);

  // draw waveform
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    const progress = duration ? time / duration : 0;
    const data = peaks.length ? peaks : new Array(120).fill(0).map((_, i) => 0.3 + 0.2 * Math.sin(i / 3));
    const realBarW = w / data.length;
    // Loop highlight band
    if (loop && duration) {
      const lx = (loop.start / duration) * w;
      const lw = ((loop.end - loop.start) / duration) * w;
      ctx.fillStyle = loopEnabled ? "oklch(0.62 0.22 295 / 0.18)" : "oklch(0.62 0.22 295 / 0.08)";
      ctx.fillRect(lx, 0, lw, h);
      ctx.fillStyle = "oklch(0.62 0.22 295)";
      ctx.fillRect(lx, 0, 1, h);
      ctx.fillRect(lx + lw - 1, 0, 1, h);
    }
    data.forEach((p, i) => {
      const barH = Math.max(2, p * h * 0.9);
      const x = i * realBarW;
      const y = (h - barH) / 2;
      ctx.fillStyle = i / data.length < progress ? "oklch(0.62 0.22 295)" : "oklch(0.4 0.07 295)";
      ctx.fillRect(x, y, Math.max(1, realBarW - 1), barH);
    });
  }, [peaks, time, duration, loop, loopEnabled, onsets, snapEnabled]);

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a || !src) return;
    if (playing) { a.pause(); setPlaying(false); }
    else { a.play(); setPlaying(true); }
  };

  const timeFromEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    return ratio * duration;
  };

  const onCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!duration) return;
    if (e.shiftKey) {
      const snapped = snapTime(timeFromEvent(e));
      dragRef.current = { startX: e.clientX, startTime: snapped };
      setLoop({ start: snapped, end: snapped });
    }
  };

  const onCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const t = snapTime(timeFromEvent(e));
    const start = Math.min(dragRef.current.startTime, t);
    const end = Math.max(dragRef.current.startTime, t);
    setLoop({ start, end });
  };

  const onCanvasMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const a = audioRef.current;
    if (dragRef.current) {
      const t = snapTime(timeFromEvent(e));
      const start = Math.min(dragRef.current.startTime, t);
      const end = Math.max(dragRef.current.startTime, t);
      dragRef.current = null;
      if (end - start < 0.2) {
        setLoop(null);
        return;
      }
      setLoop({ start, end });
      setLoopEnabled(true);
      if (a) a.currentTime = start;
      return;
    }
    if (!a || !duration) return;
    a.currentTime = timeFromEvent(e);
  };

  const fmt = (s: number) => {
    if (!isFinite(s)) return "0:00";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  return (
    <div
      data-lm-dropzone
      onDragEnter={(e) => { e.preventDefault(); dropDepth.current++; setDropOver(true); }}
      onDragOver={(e) => { e.preventDefault(); }}
      onDragLeave={(e) => { e.preventDefault(); dropDepth.current = Math.max(0, dropDepth.current - 1); if (dropDepth.current === 0) setDropOver(false); }}
      onDrop={onDropZone}
      className={`relative bg-card border rounded-lg p-4 space-y-3 transition-colors ${dropOver ? "border-primary ring-2 ring-primary/40" : "border-border"}`}
    >
      {dropOver && (
        <div className="pointer-events-none absolute inset-0 z-10 rounded-lg bg-primary/15 backdrop-blur-[1px] flex items-center justify-center">
          <div className="font-display tracking-widest text-primary text-lg">DROP BEAT TO LOAD</div>
        </div>
      )}
      {/* Stacked waveforms — vocal on top, beat below, same width / aligned */}
      <div className="flex items-stretch gap-3">
        <div className="flex flex-col w-16 text-[10px] uppercase tracking-widest font-display">
          <span className="flex-1 flex items-center text-primary/80 [text-shadow:0_0_8px_oklch(0.62_0.22_295/0.6)]">
            {recording ? <span className="text-destructive animate-pulse">● REC</span> : "Vocal"}
          </span>
          <span className="flex-1 flex items-center text-primary/80 [text-shadow:0_0_8px_oklch(0.62_0.22_295/0.6)]">Beat</span>
        </div>
        <div className="flex-1 flex flex-col gap-1">
          <div className="relative h-14">
            {recording ? (
              <LiveCanvas peaks={livePeaks} />
      ) : take ? (
              <TakeCanvas
                take={take}
                canvasRef={vocalCanvasRef}
                audioRef={vocalAudioRef}
                playing={vocalPlaying}
                setPlaying={setVocalPlaying}
                onClear={() => vocalStore.removeTake(take.id)}
              />
            ) : (
              <div className="h-full rounded bg-background/20 flex items-center justify-center text-[10px] uppercase tracking-widest text-muted-foreground/50">
                tap mic to record
              </div>
            )}
          </div>
          <div className="relative">
            <canvas
              ref={canvasRef}
              onMouseDown={onCanvasMouseDown}
              onMouseMove={onCanvasMouseMove}
              onMouseUp={onCanvasMouseUp}
              title="Click to seek · Shift+drag to loop"
              className="w-full h-14 cursor-pointer rounded bg-background/40"
            />
            <span className="pointer-events-none absolute right-2 top-1 text-[10px] uppercase tracking-widest text-muted-foreground/60">
              shift + drag to loop
            </span>
          </div>
        </div>
      </div>

      {/* Compact transport row */}
      <div className="flex items-center gap-2 pt-2 border-t border-border/60">
        <label>
          <input type="file" accept="audio/mpeg,audio/wav,audio/mp3,.mp3,.wav" className="hidden" onChange={handleUpload} />
          <Button asChild variant="outline" size="sm">
            <span className="cursor-pointer flex items-center gap-2">
              <Upload className="h-3.5 w-3.5" />
              {fileName ? "Change" : "MP3"}
            </span>
          </Button>
        </label>
        <Button
          size="icon"
          variant="outline"
          onClick={() => { const a = audioRef.current; if (a) a.currentTime = Math.max(0, time - 10); }}
          disabled={!src}
          className="h-8 w-8"
          title="Rewind 10s"
        >
          <SkipBack className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" onClick={togglePlay} disabled={!src} className="rounded-full h-8 w-8">
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={() => { const a = audioRef.current; if (a) a.currentTime = Math.min(duration || 0, time + 10); }}
          disabled={!src}
          className="h-8 w-8"
          title="Forward 10s"
        >
          <SkipForward className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="icon"
          variant={snapEnabled ? "default" : "outline"}
          onClick={() => setSnapEnabled((v) => !v)}
          className="h-8 w-8"
          title={snapEnabled ? "Snap to beat: ON" : "Snap to beat: OFF"}
        >
          <Magnet className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="icon"
          variant={loopEnabled && loop ? "default" : "outline"}
          onClick={() => loop ? setLoopEnabled((v) => !v) : null}
          disabled={!loop}
          className="h-8 w-8"
          title={loop ? `Loop ${fmt(loop.start)}–${fmt(loop.end)}` : "Shift+drag waveform to set a loop"}
        >
          <Repeat className="h-3.5 w-3.5" />
        </Button>
        {loop && (
          <Button size="icon" variant="ghost" onClick={() => setLoop(null)} className="h-8 w-8" title="Clear loop">
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
        <div className="font-mono text-[11px] text-primary/70 tabular-nums ml-1 [text-shadow:0_0_6px_oklch(0.62_0.22_295/0.5)]">
          {fmt(time)} / {fmt(duration)}
        </div>
        <div className="flex-1" />
        <div className="flex items-center gap-2 w-32">
          <Volume2 className="h-3.5 w-3.5 text-muted-foreground" />
          <Slider value={[volume * 100]} max={100} step={1} onValueChange={(v) => setVolume(v[0] / 100)} />
        </div>
        {src && <audio ref={audioRef} src={src} />}
      </div>
    </div>
  );
}

function TakeCanvas({
  take, canvasRef, audioRef, playing, setPlaying, onClear,
}: {
  take: { url: string; peaks: number[]; duration: number; startOffset: number; sampleInterval: number };
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  playing: boolean;
  setPlaying: (p: boolean) => void;
  onClear: () => void;
}) {
  const [time, setTime] = useState(0);
  const { beatDuration, beatTime } = useVocalState();

  useEffect(() => {
    const a = audioRef.current; if (!a) return;
    const onT = () => setTime(a.currentTime);
    const onEnd = () => setPlaying(false);
    a.addEventListener("timeupdate", onT);
    a.addEventListener("ended", onEnd);
    return () => { a.removeEventListener("timeupdate", onT); a.removeEventListener("ended", onEnd); };
  }, [audioRef, setPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    const data = take.peaks;
    if (!data.length || !beatDuration) return;
    const interval = take.sampleInterval || take.duration / data.length;
    const pxPerSec = w / beatDuration;
    const startX = take.startOffset * pxPerSec;
    const bw = Math.max(1, interval * pxPerSec);
    const playheadX = beatTime * pxPerSec;
    data.forEach((p, i) => {
      const x = startX + i * bw;
      if (x + bw < 0 || x > w) return;
      const barH = Math.max(2, p * h * 0.9);
      const y = (h - barH) / 2;
      ctx.fillStyle = x < playheadX ? "oklch(0.72 0.22 295)" : "oklch(0.45 0.14 295)";
      ctx.fillRect(x, y, Math.max(1, bw - 0.5), barH);
    });
  }, [take, time, beatDuration, beatTime, canvasRef]);

  const toggle = () => {
    const a = audioRef.current; if (!a) return;
    if (playing) { a.pause(); setPlaying(false); } else { a.play(); setPlaying(true); }
  };

  return (
    <div className="relative h-full">
      <canvas ref={canvasRef} className="w-full h-full rounded bg-background/40" />
      <div className="absolute top-0.5 right-1 flex items-center gap-1">
        <Button size="icon" variant="ghost" onClick={toggle} className="h-5 w-5 text-primary/80 hover:text-primary">
          {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
        </Button>
        <a href={take.url} download="take.webm" className="text-[10px] uppercase tracking-widest text-primary/70 hover:text-primary [text-shadow:0_0_6px_oklch(0.62_0.22_295/0.5)]">save</a>
        <Button size="icon" variant="ghost" onClick={onClear} className="h-5 w-5 text-muted-foreground hover:text-destructive"><X className="h-3 w-3" /></Button>
      </div>
      <audio ref={audioRef} src={take.url} />
    </div>
  );
}

function LiveCanvas({ peaks }: { peaks: number[] }) {
  const { beatDuration, beatTime, recordStartOffset, sampleInterval } = useVocalState();
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current; if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    if (!peaks.length) return;
    if (beatDuration > 0) {
      // Aligned to beat timeline
      const pxPerSec = w / beatDuration;
      const startX = recordStartOffset * pxPerSec;
      const bw = Math.max(1, sampleInterval * pxPerSec);
      peaks.forEach((p, i) => {
        const x = startX + i * bw;
        if (x + bw < 0 || x > w) return;
        const barH = Math.max(2, p * h * 0.95);
        const y = (h - barH) / 2;
        ctx.fillStyle = "oklch(0.72 0.22 295)";
        ctx.fillRect(x, y, Math.max(1, bw - 0.5), barH);
      });
      // playhead
      ctx.fillStyle = "oklch(0.85 0.15 295)";
      ctx.fillRect(beatTime * pxPerSec, 0, 1, h);
    } else {
      // No beat — fall back to scrolling fill
      const bw = w / Math.max(peaks.length, 60);
      peaks.forEach((p, i) => {
        const barH = Math.max(2, p * h * 0.95);
        const x = i * bw;
        const y = (h - barH) / 2;
        ctx.fillStyle = "oklch(0.72 0.22 295)";
        ctx.fillRect(x, y, Math.max(1, bw - 1), barH);
      });
    }
  }, [peaks, beatDuration, beatTime, recordStartOffset, sampleInterval]);
  return <canvas ref={ref} className="w-full h-full rounded bg-background/40" />;
}
