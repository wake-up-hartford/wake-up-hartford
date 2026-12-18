import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Pause, Play, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { synthesizeStory } from "@/lib/tts.functions";
import { withSession } from "@/lib/track-event";

type Props = {
  text: string | null | undefined;
  /** Stable cache key (e.g. tract id + tone + language). Audio is cached per key in memory. */
  cacheKey: string;
  /** A saved recording to play. Without one, the text is recorded on the spot. */
  audioUrl?: string;
  language?: "en" | "es";
  /** Extra classes for the button, such as a solid action style. */
  className?: string;
};

const audioCache = new Map<string, string>(); // cacheKey -> object URL

export function ListenButton({ text, cacheKey, audioUrl, language = "en", className }: Props) {
  const synth = withSession(useServerFn(synthesizeStory));
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "playing" | "paused" | "error">("idle");
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Stop & reset whenever the underlying text changes
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setStatus("idle");
    setErrMsg(null);
  }, [cacheKey]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  // onMissing: what to do if the file can't be played, such as a saved
  // recording that hasn't been made yet.
  const playFromUrl = (url: string, onMissing?: () => void) => {
    const audio = new Audio(url);
    let started = false;
    let failed = false; // the error and the play() rejection can both fire
    const fail = () => {
      if (failed) return;
      failed = true;
      if (!started && onMissing) return onMissing();
      setStatus("error");
      setErrMsg("Couldn't play audio.");
    };
    audioRef.current = audio;
    audio.onended = () => setStatus("idle");
    audio.onpause = () => {
      if (!audio.ended) setStatus("paused");
    };
    audio.onplay = () => setStatus("playing");
    // "play" fires as soon as play() is called, even for a missing file;
    // "playing" only once sound starts.
    audio.onplaying = () => {
      started = true;
    };
    audio.onerror = fail;
    void audio.play().catch(fail);
  };

  const handleClick = async () => {
    if (!text) return;

    if (status === "playing" && audioRef.current) {
      audioRef.current.pause();
      return;
    }
    if (status === "paused" && audioRef.current) {
      void audioRef.current.play();
      return;
    }

    const made = audioCache.get(cacheKey);
    if (made) {
      playFromUrl(made);
      return;
    }
    // Until a saved recording is added, make the audio on the spot instead.
    if (audioUrl) {
      setStatus("loading");
      playFromUrl(audioUrl, () => void makeAndPlay());
      return;
    }
    await makeAndPlay();
  };

  const makeAndPlay = async () => {
    if (!text) return;
    setStatus("loading");
    setErrMsg(null);
    try {
      const result = await synth({ data: { text, language } });
      if ("error" in result) throw new Error(result.error);
      const url = `data:${result.mimeType};base64,${result.audioBase64}`;
      audioCache.set(cacheKey, url);
      playFromUrl(url);
    } catch (e) {
      console.error(e);
      setStatus("error");
      setErrMsg(e instanceof Error ? e.message : "Couldn't generate audio.");
    }
  };


  const disabled = !text || status === "loading";
  const labels = language === "es"
    ? { loading: "Cargando…", pause: "Pausar", resume: "Reanudar", play: "Escuchar" }
    : { loading: "Loading…", pause: "Pause", resume: "Resume", play: "Click to Listen" };
  const label =
    status === "loading"
      ? labels.loading
      : status === "playing"
        ? labels.pause
        : status === "paused"
          ? labels.resume
          : labels.play;
  const Icon =
    status === "loading" ? Loader2 : status === "playing" ? Pause : status === "paused" ? Play : Volume2;


  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={handleClick} disabled={disabled} className={className}>
        <Icon className={`h-4 w-4 ${status === "loading" ? "animate-spin" : ""}`} />
        {label}
      </Button>
      {status === "error" && errMsg && (
        <span className="text-xs text-destructive">{errMsg}</span>
      )}
    </div>
  );
}
