import { Play, Pause, X, Loader2, Music, SkipBack, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { globalPlayer, useGlobalPlayer } from "@/hooks/useGlobalPlayer";

function fmt(s: number) {
  if (!isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

export function NowPlayingBar() {
  const { beat, isPlaying, isLoading, currentTime, duration } = useGlobalPlayer();
  if (!beat) return null;

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="max-w-5xl mx-auto px-4 py-2 flex items-center gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="h-9 w-9 rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <Music className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display tracking-wider truncate text-sm">{beat.title}</div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Now playing</div>
          </div>
        </div>

        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 shrink-0"
          onClick={() => globalPlayer.seek(Math.max(0, currentTime - 10))}
          aria-label="Rewind 10 seconds"
        >
          <SkipBack className="h-4 w-4" />
        </Button>

        <Button
          size="icon"
          variant="default"
          className="h-9 w-9 rounded-full shrink-0"
          onClick={() => (isPlaying ? globalPlayer.pause() : globalPlayer.resume())}
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </Button>

        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 shrink-0"
          onClick={() => globalPlayer.seek(Math.min(duration || 0, currentTime + 10))}
          aria-label="Forward 10 seconds"
        >
          <SkipForward className="h-4 w-4" />
        </Button>

        <div className="hidden sm:flex items-center gap-2 flex-[2] min-w-[180px]">
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground w-9 text-right">
            {fmt(currentTime)}
          </span>
          <Slider
            value={[duration ? (currentTime / duration) * 100 : 0]}
            max={100}
            step={0.1}
            onValueChange={(v) => duration && globalPlayer.seek((v[0] / 100) * duration)}
          />
          <span className="font-mono text-[10px] tabular-nums text-muted-foreground w-9">
            {fmt(duration)}
          </span>
        </div>

        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 shrink-0"
          onClick={() => globalPlayer.stop()}
          aria-label="Close player"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}