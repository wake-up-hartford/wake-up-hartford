import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pickVoice, splitSentences, type SpeechLanguage } from "@/lib/read-aloud";

type Props = {
  text: string;
  language?: SpeechLanguage;
  /** Extra classes for the button, such as a solid action style. */
  className?: string;
};

const LABELS = {
  en: {
    pause: "Pause",
    resume: "Resume",
    play: "Click to Listen",
    error: "Your device couldn't read this aloud.",
  },
  es: {
    pause: "Pausar",
    resume: "Reanudar",
    play: "Escuchar",
    error: "Tu dispositivo no pudo leer esto en voz alta.",
  },
};

// Reads a story aloud with the voice built into the person's phone or computer,
// so it's free and needs no account. The button is hidden when the device can't
// do it, or has no voice for the language.
export function ListenButton({ text, language = "en", className }: Props) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[] | null>(null); // null: can't read aloud
  const [status, setStatus] = useState<"idle" | "playing" | "paused" | "error">("idle");
  const next = useRef(0); // the sentence to read next
  const run = useRef(0); // goes up on every start and stop, so old events are ignored
  const active = useRef(false);
  const queued = useRef<SpeechSynthesisUtterance[]>([]); // some browsers drop speech nothing refers to
  const timer = useRef<number | undefined>(undefined);

  // Browsers often load their list of voices a moment after the page.
  useEffect(() => {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", load);
  }, []);

  const stop = () => {
    run.current++;
    window.clearTimeout(timer.current);
    if (active.current) window.speechSynthesis.cancel();
    active.current = false;
  };

  // Stop and go back to the start when the story changes, and stop on leaving.
  useEffect(() => {
    next.current = 0;
    setStatus("idle");
    return stop;
  }, [text, language]);

  // An empty list can just mean the browser doesn't share it, so still offer the button.
  if (!voices || (voices.length > 0 && !pickVoice(voices, language))) return <span />;

  const start = () => {
    const synth = window.speechSynthesis;
    const sentences = splitSentences(text);
    const voice = pickVoice(voices, language);
    stop();
    synth.cancel(); // stops any other story
    const thisRun = run.current;
    const current = () => run.current === thisRun;
    let heard = false;
    active.current = true;
    setStatus("playing");

    const fail = () => {
      stop();
      setStatus("error");
    };
    // Some browsers accept the speech but never play it.
    timer.current = window.setTimeout(() => current() && fail(), 5000);

    // One piece per sentence: some browsers cut off long speech, and pausing
    // isn't reliable on Android, so Resume starts again at the same sentence.
    queued.current = sentences.slice(next.current).map((sentence, i) => {
      const index = next.current + i;
      const speech = new SpeechSynthesisUtterance(sentence);
      speech.lang = voice?.lang.replace("_", "-") ?? (language === "es" ? "es-US" : "en-US");
      if (voice) speech.voice = voice;
      speech.onstart = () => {
        if (!current()) return;
        heard = true;
        window.clearTimeout(timer.current);
        next.current = index;
      };
      speech.onend = () => {
        if (!current() || index < sentences.length - 1) return;
        if (!heard) return fail(); // finished without a sound
        stop();
        next.current = 0;
        setStatus("idle");
      };
      speech.onerror = (e) => {
        if (!current()) return;
        // Another story started, or the browser stopped this one.
        if (e.error === "interrupted" || e.error === "canceled") {
          run.current++;
          window.clearTimeout(timer.current);
          active.current = false;
          setStatus("paused");
        } else fail();
      };
      return speech;
    });
    queued.current.forEach((speech) => synth.speak(speech));
  };

  const handleClick = () => {
    if (status !== "playing") return start();
    stop();
    setStatus("paused");
  };

  const labels = LABELS[language];
  const label =
    status === "playing" ? labels.pause : status === "paused" ? labels.resume : labels.play;
  const Icon = status === "playing" ? Pause : status === "paused" ? Play : Volume2;

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={handleClick} className={className}>
        <Icon aria-hidden="true" className="h-4 w-4" />
        {label}
      </Button>
      {status === "error" && (
        <span role="alert" className="text-xs text-destructive">
          {labels.error}
        </span>
      )}
    </div>
  );
}
