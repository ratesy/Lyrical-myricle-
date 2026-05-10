import { useSyncExternalStore } from "react";

export type GlobalBeat = {
  id: string;
  title: string;
  src: string;
  artwork?: string;
};

type State = {
  beat: GlobalBeat | null;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
};

let audio: HTMLAudioElement | null = null;
let state: State = {
  beat: null,
  isPlaying: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
};
const listeners = new Set<() => void>();

function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function ensureAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (audio) return audio;
  const a = new Audio();
  a.preload = "metadata";
  a.addEventListener("play", () => {
    setState({ isPlaying: true });
    setMediaPlaybackState("playing");
    updatePositionState();
  });
  a.addEventListener("pause", () => {
    setState({ isPlaying: false });
    setMediaPlaybackState("paused");
    updatePositionState();
  });
  a.addEventListener("ended", () => {
    setState({ isPlaying: false, currentTime: 0 });
    setMediaPlaybackState("none");
  });
  a.addEventListener("waiting", () => setState({ isLoading: true }));
  a.addEventListener("playing", () => setState({ isLoading: false }));
  a.addEventListener("canplay", () => setState({ isLoading: false }));
  a.addEventListener("loadedmetadata", () => {
    setState({ duration: a.duration || 0 });
    updatePositionState();
  });
  a.addEventListener("timeupdate", () => {
    setState({ currentTime: a.currentTime });
    updatePositionState();
  });
  a.addEventListener("ratechange", () => updatePositionState());
  a.addEventListener("error", () => setState({ isPlaying: false, isLoading: false }));
  audio = a;
  return a;
}

function setMediaPlaybackState(s: MediaSessionPlaybackState) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  try {
    navigator.mediaSession.playbackState = s;
  } catch {
    // ignore
  }
}

function updatePositionState() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  if (!audio || !isFinite(audio.duration) || audio.duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState?.({
      duration: audio.duration,
      position: Math.min(audio.currentTime, audio.duration),
      playbackRate: audio.playbackRate || 1,
    });
  } catch {
    // ignore — some browsers throw on invalid values
  }
}

function setMediaSession(beat: GlobalBeat) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  try {
    const artwork = beat.artwork
      ? [
          { src: beat.artwork, sizes: "192x192", type: "image/png" },
          { src: beat.artwork, sizes: "512x512", type: "image/png" },
        ]
      : undefined;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: beat.title,
      artist: "Lyrical Mirical Studios",
      album: "Beats",
      artwork,
    });

    const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // unsupported action on this platform — ignore
      }
    };

    set("play", () => globalPlayer.resume());
    set("pause", () => globalPlayer.pause());
    set("stop", () => globalPlayer.stop());
    set("seekto", (d) => {
      if (typeof d.seekTime === "number") {
        globalPlayer.seek(d.seekTime);
        updatePositionState();
      }
    });
    set("seekbackward", (d) => {
      const offset = d.seekOffset ?? 10;
      if (audio) globalPlayer.seek(Math.max(0, audio.currentTime - offset));
    });
    set("seekforward", (d) => {
      const offset = d.seekOffset ?? 10;
      if (audio) globalPlayer.seek(audio.currentTime + offset);
    });
    // Mark previous/next as unsupported (single-track player)
    set("previoustrack", null);
    set("nexttrack", null);
  } catch {
    // ignore — Media Session API not available everywhere
  }
}

export const globalPlayer = {
  play(beat: GlobalBeat) {
    const a = ensureAudio();
    if (!a) return;
    if (state.beat?.id !== beat.id || a.src !== beat.src) {
      a.pause();
      a.src = beat.src;
      a.currentTime = 0;
      setState({ beat, currentTime: 0, duration: 0, isLoading: true });
      setMediaSession(beat);
    } else {
      setState({ beat });
    }
    a.play().catch(() => setState({ isPlaying: false, isLoading: false }));
  },
  pause() {
    audio?.pause();
  },
  resume() {
    if (!audio || !state.beat) return;
    audio.play().catch(() => setState({ isPlaying: false }));
  },
  toggle(beat: GlobalBeat) {
    if (state.beat?.id === beat.id) {
      if (state.isPlaying) this.pause();
      else this.resume();
    } else {
      this.play(beat);
    }
  },
  seek(t: number) {
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(t, audio.duration || t));
  },
  stop() {
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setMediaPlaybackState("none");
    if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
      try {
        navigator.mediaSession.metadata = null;
      } catch {
        // ignore
      }
    }
    setState({ beat: null, isPlaying: false, isLoading: false, currentTime: 0, duration: 0 });
  },
  setVolume(v: number) {
    if (audio) audio.volume = Math.max(0, Math.min(1, v));
  },
  getState(): State {
    return state;
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const serverSnapshot: State = {
  beat: null,
  isPlaying: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
};

export function useGlobalPlayer() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => serverSnapshot,
  );
}