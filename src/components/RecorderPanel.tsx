import { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Square, Pause, Play, X, Headphones, AlertTriangle, Trash2, Download, Settings2, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { toast } from "sonner";
import {
  vocalStore, useVocalState, computePeaks,
  createRecorderEngine, type RecorderEngine, type EngineLevels,
} from "@/lib/vocalRecorder";

type Device = { deviceId: string; label: string };

export function RecorderPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useVocalState();
  const { settings, takes, activeTakeId, recording } = state;
  const [inputs, setInputs] = useState<Device[]>([]);
  const [outputs, setOutputs] = useState<Device[]>([]);
  const [outputSupported, setOutputSupported] = useState(true);
  const [levels, setLevels] = useState<EngineLevels>({ peak: 0, rms: 0, clip: false });
  const [elapsed, setElapsed] = useState(0);
  const [armed, setArmed] = useState(false); // count-in running
  const engineRef = useRef<RecorderEngine | null>(null);
  const startTsRef = useRef(0);
  const elapsedTimerRef = useRef<number | null>(null);
  const stopAtBeatRef = useRef<number | null>(null);
  const [confirmMonitor, setConfirmMonitor] = useState(false);

  // Refresh devices when panel opens
  const loadDevices = async () => {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      setInputs(list.filter((d) => d.kind === "audioinput").map((d) => ({ deviceId: d.deviceId, label: d.label || "Microphone" })));
      setOutputs(list.filter((d) => d.kind === "audiooutput").map((d) => ({ deviceId: d.deviceId, label: d.label || "Speakers" })));
    } catch { /* */ }
  };
  useEffect(() => {
    setOutputSupported(typeof (HTMLMediaElement.prototype as any).setSinkId === "function");
    if (!open) return;
    loadDevices();
    const onChange = () => loadDevices();
    navigator.mediaDevices?.addEventListener?.("devicechange", onChange);
    return () => { navigator.mediaDevices?.removeEventListener?.("devicechange", onChange); };
  }, [open]);

  // Permission prompt to populate device labels
  const requestPermission = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
      await loadDevices();
    } catch (e: any) { toast.error(e?.message ?? "Mic permission denied"); }
  };

  const updateOutput = (id: string) => {
    vocalStore.updateSettings({ outputDeviceId: id });
    window.dispatchEvent(new CustomEvent("lm:output-device", { detail: { deviceId: id } }));
  };

  const toggleMonitor = () => {
    if (!settings.monitor && !settings.monitorAck) { setConfirmMonitor(true); return; }
    const next = !settings.monitor;
    vocalStore.updateSettings({ monitor: next });
    engineRef.current?.setMonitor(next);
  };
  const ackMonitor = (on: boolean) => {
    setConfirmMonitor(false);
    if (on) {
      vocalStore.updateSettings({ monitor: true, monitorAck: true });
      engineRef.current?.setMonitor(true);
    }
  };

  // Live waveform pump for the BeatPlayer's existing visualizer
  const livePumpRef = useRef<{ stop: () => void } | null>(null);

  const beginCapture = async () => {
    const eng = engineRef.current;
    if (!eng) return;
    vocalStore.clearLivePeaks();
    vocalStore.setRecording(true);
    startTsRef.current = performance.now();
    setElapsed(0);
    elapsedTimerRef.current = window.setInterval(() => {
      setElapsed((performance.now() - startTsRef.current) / 1000);
    }, 100);
    // Pump live peaks from levels
    let tick = 0;
    const off = eng.subscribeLevels((l) => {
      tick++;
      if (tick % 3 === 0) vocalStore.pushLivePeak(Math.min(1, l.rms * 3));
    });
    livePumpRef.current = { stop: off };
    if (settings.autoArm) window.dispatchEvent(new CustomEvent("lm:beat-play"));
    await eng.start();

    // Punch-in auto-stop
    if (settings.punchIn) {
      const loopEnd = (window as any).__lmLoopEnd as number | undefined;
      if (typeof loopEnd === "number") stopAtBeatRef.current = loopEnd;
    }
  };

  // Watch beat time for punch-in auto stop
  useEffect(() => {
    if (!recording || stopAtBeatRef.current == null) return;
    if (state.beatTime >= stopAtBeatRef.current) {
      stopAtBeatRef.current = null;
      stop();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.beatTime, recording]);

  const startRecord = async () => {
    try {
      if (!engineRef.current) {
        engineRef.current = await createRecorderEngine({
          inputDeviceId: settings.inputDeviceId,
          inputGain: settings.inputGain,
          monitor: settings.monitor && settings.monitorAck,
        });
      }
      const eng = engineRef.current!;
      // Count-in
      const bars = settings.countInBars;
      if (bars > 0) {
        setArmed(true);
        const beat = 60 / settings.bpm;
        const total = bars * 4;
        const t0 = eng.context.currentTime + 0.05;
        for (let i = 0; i < total; i++) eng.playClick(t0 + i * beat);
        const wait = total * beat * 1000 + 50;
        await new Promise((r) => setTimeout(r, wait));
        setArmed(false);
      }
      await beginCapture();
    } catch (e: any) {
      toast.error(e?.message ?? "Couldn't start recording");
      setArmed(false);
    }
  };

  const stop = async () => {
    const eng = engineRef.current;
    if (!eng) return;
    const startOffset = vocalStore.get().recordStartOffset;
    const blob = await eng.stop();
    livePumpRef.current?.stop();
    livePumpRef.current = null;
    if (elapsedTimerRef.current) { clearInterval(elapsedTimerRef.current); elapsedTimerRef.current = null; }
    vocalStore.setRecording(false);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    try {
      const { peaks, duration } = await computePeaks(blob);
      const safeDur = Number.isFinite(duration) && duration > 0 ? duration : Math.max(0.1, elapsed);
      vocalStore.addTake({ url, peaks, duration: safeDur, createdAt: Date.now(), startOffset, sampleInterval: safeDur / Math.max(1, peaks.length) });
    } catch {
      vocalStore.addTake({ url, peaks: [], duration: elapsed, createdAt: Date.now(), startOffset, sampleInterval: 0.05 });
    }
    toast.success("Take saved");
  };

  // Subscribe to engine levels for the meter
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const off = eng.subscribeLevels(setLevels);
    return off;
  }, [open, recording]);

  // Cleanup engine when panel closes
  useEffect(() => {
    if (open) return;
    if (recording) return;
    const eng = engineRef.current;
    if (eng) { eng.destroy(); engineRef.current = null; }
  }, [open, recording]);

  const setInput = async (id: string) => {
    vocalStore.updateSettings({ inputDeviceId: id });
    if (engineRef.current && !recording) {
      engineRef.current.destroy();
      engineRef.current = null;
    }
  };

  const setGain = (v: number) => {
    vocalStore.updateSettings({ inputGain: v });
    engineRef.current?.setInputGain(v);
  };

  if (!open) return null;

  const meterPct = Math.min(100, levels.peak * 100);
  const rmsPct = Math.min(100, levels.rms * 140);

  return (
    <div className="fixed bottom-6 right-6 z-40 w-[380px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-3rem)] overflow-y-auto bg-card border-2 border-foreground rounded-lg shadow-[6px_6px_0_0_hsl(var(--foreground))]">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-gradient-to-r from-primary/30 to-transparent">
        <div className="flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-primary" />
          <span className="font-display text-lg tracking-widest">RECORDER</span>
        </div>
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>

      <div className="p-3 space-y-3">
        {/* Device routing */}
        <div className="space-y-2">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Input</div>
          <div className="flex gap-1">
            <select
              value={settings.inputDeviceId ?? ""}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 bg-background border border-border rounded-md px-2 py-1.5 text-sm"
            >
              <option value="">Default microphone</option>
              {inputs.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
            </select>
            {!inputs.some((i) => i.label) && (
              <Button size="sm" variant="outline" onClick={requestPermission}>Allow</Button>
            )}
          </div>

          <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-2">Output</div>
          <select
            value={settings.outputDeviceId ?? ""}
            onChange={(e) => updateOutput(e.target.value)}
            disabled={!outputSupported}
            className="w-full bg-background border border-border rounded-md px-2 py-1.5 text-sm disabled:opacity-60"
          >
            <option value="">System default</option>
            {outputs.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.label}</option>)}
          </select>
          {!outputSupported && (
            <div className="text-[10px] text-muted-foreground">Output routing not supported in this browser.</div>
          )}
        </div>

        {/* Gain + meter */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-muted-foreground">
            <span>Input gain</span>
            <span>{Math.round(settings.inputGain * 100)}%</span>
          </div>
          <Slider value={[settings.inputGain * 100]} max={200} step={1} onValueChange={(v) => setGain(v[0] / 100)} />
          <div className="relative h-3 mt-1 rounded bg-background/60 overflow-hidden border border-border">
            <div className="absolute inset-y-0 left-0 bg-primary/40" style={{ width: `${rmsPct}%` }} />
            <div className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${meterPct}%`, mixBlendMode: "screen" }} />
            {levels.clip && <div className="absolute inset-0 bg-destructive/40 animate-pulse" />}
            <div className="absolute right-1 top-0 bottom-0 w-px bg-destructive/80" />
          </div>
        </div>

        {/* Monitoring + count-in + bpm + punch */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={toggleMonitor}
            className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-xs ${settings.monitor ? "bg-primary text-primary-foreground border-primary" : "border-border bg-background hover:bg-secondary"}`}
          >
            <Headphones className="h-3.5 w-3.5" /> Monitor {settings.monitor ? "ON" : "OFF"}
          </button>
          <label className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-xs cursor-pointer ${settings.punchIn ? "bg-primary text-primary-foreground border-primary" : "border-border bg-background hover:bg-secondary"}`}>
            <input type="checkbox" className="hidden" checked={settings.punchIn} onChange={(e) => vocalStore.updateSettings({ punchIn: e.target.checked })} />
            Punch-in (loop)
          </label>
          <label className={`flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-xs cursor-pointer ${settings.autoArm ? "bg-primary text-primary-foreground border-primary" : "border-border bg-background hover:bg-secondary"}`}>
            <input type="checkbox" className="hidden" checked={settings.autoArm} onChange={(e) => vocalStore.updateSettings({ autoArm: e.target.checked })} />
            Auto-arm beat
          </label>
          <div className="flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1.5 text-xs">
            <span className="text-muted-foreground">BPM</span>
            <input
              type="number"
              min={40}
              max={240}
              value={settings.bpm}
              onChange={(e) => vocalStore.updateSettings({ bpm: Math.max(40, Math.min(240, +e.target.value || 90)) })}
              className="w-12 bg-transparent outline-none"
            />
          </div>
          <div className="col-span-2 flex items-center gap-1 text-xs">
            <span className="text-muted-foreground mr-1">Count-in:</span>
            {[0, 1, 2].map((n) => (
              <button
                key={n}
                onClick={() => vocalStore.updateSettings({ countInBars: n as 0 | 1 | 2 })}
                className={`px-2 py-1 rounded border ${settings.countInBars === n ? "bg-primary text-primary-foreground border-primary" : "border-border bg-background hover:bg-secondary"}`}
              >{n === 0 ? "Off" : `${n} bar${n > 1 ? "s" : ""}`}</button>
            ))}
          </div>
        </div>

        {/* Transport */}
        <div className="flex items-center gap-2 pt-2 border-t border-border/60">
          {!recording ? (
            <Button onClick={startRecord} disabled={armed} className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground">
              <Circle className="h-3.5 w-3.5 fill-current" /> {armed ? "Counting in…" : "Record"}
            </Button>
          ) : (
            <>
              <Button onClick={stop} className="flex-1">
                <Square className="h-3.5 w-3.5 fill-current" /> Stop
              </Button>
              <Button variant="outline" onClick={() => engineRef.current?.pause()}><Pause className="h-3.5 w-3.5" /></Button>
              <Button variant="outline" onClick={() => engineRef.current?.resume()}><Play className="h-3.5 w-3.5" /></Button>
            </>
          )}
          <div className="font-mono text-xs tabular-nums text-primary/80 w-14 text-right">{fmt(elapsed)}</div>
        </div>

        {/* Takes */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Takes</div>
            {takes.length > 0 && (
              <button onClick={() => vocalStore.clearTakes()} className="text-[10px] text-muted-foreground hover:text-destructive uppercase tracking-widest">Clear all</button>
            )}
          </div>
          {takes.length === 0 && <div className="text-xs text-muted-foreground">No takes yet.</div>}
          {takes.map((t) => (
            <TakeRow key={t.id} take={t} active={t.id === activeTakeId} />
          ))}
        </div>
      </div>

      {confirmMonitor && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/80 backdrop-blur-sm rounded-lg p-4">
          <div className="bg-card border-2 border-foreground rounded-lg p-4 max-w-[300px] space-y-3 text-sm">
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" />
              <span className="font-display tracking-widest">HEADPHONES REQUIRED</span>
            </div>
            <p className="text-muted-foreground text-xs">
              Live monitoring routes your mic to your speakers — without headphones this will create a feedback loop and damage your recording.
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => ackMonitor(false)}>Cancel</Button>
              <Button size="sm" className="flex-1" onClick={() => ackMonitor(true)}>I'm wearing headphones</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TakeRow({ take, active }: { take: { id: string; name: string; url: string; duration: number }; active: boolean }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(take.name);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const settings = useVocalState().settings;

  useEffect(() => {
    const a = audioRef.current; if (!a) return;
    if (settings.outputDeviceId && (a as any).setSinkId) {
      (a as any).setSinkId(settings.outputDeviceId).catch(() => {});
    }
  }, [settings.outputDeviceId]);

  const toggle = () => {
    const a = audioRef.current; if (!a) return;
    if (playing) { a.pause(); setPlaying(false); } else { a.play(); setPlaying(true); }
  };

  return (
    <div className={`flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs ${active ? "border-primary bg-primary/10" : "border-border bg-background"}`}>
      <button onClick={() => vocalStore.setActiveTake(take.id)} title="Set active" className={`h-2 w-2 rounded-full ${active ? "bg-primary" : "bg-muted-foreground/40"}`} />
      <button onClick={toggle} className="text-muted-foreground hover:text-foreground">
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </button>
      {editing ? (
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => { vocalStore.renameTake(take.id, name.trim() || take.name); setEditing(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
          className="flex-1 bg-transparent border-b border-border outline-none"
        />
      ) : (
        <button onDoubleClick={() => setEditing(true)} className="flex-1 text-left truncate">{take.name}</button>
      )}
      <span className="text-muted-foreground tabular-nums">{fmt(take.duration)}</span>
      <a href={take.url} download={`${take.name}.webm`} className="text-muted-foreground hover:text-foreground"><Download className="h-3.5 w-3.5" /></a>
      <button onClick={() => vocalStore.removeTake(take.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
      <audio ref={audioRef} src={take.url} onEnded={() => setPlaying(false)} />
    </div>
  );
}

function fmt(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}