import { useState } from "react";
import { BookOpen, Check, Copy } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ListenButton } from "@/components/ListenButton";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/lib/language";
import { neighborhoodStory, storyAudioPath } from "@/lib/neighborhood-stories";

export function NeighborhoodStoryDialog({ neighborhood }: { neighborhood: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [language] = useLanguage();
  const story = neighborhoodStory(neighborhood, language);
  if (!story) return null;

  const audio = storyAudioPath(neighborhood, language, story);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(story);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setCopied(false);
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary transition hover:bg-primary/20"
        >
          <BookOpen className="h-4 w-4" />
          Listen to Neighborhood's Story
        </button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{neighborhood}</DialogTitle>
          <DialogDescription className="text-xs">The numbers on this page, told as a story.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <LanguageToggle />
          <ListenButton text={story} cacheKey={audio} audioUrl={audio} language={language} />
        </div>

        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 py-2">
          <div lang={language} className="space-y-3 text-[15px] leading-relaxed text-foreground/90">
            {story.split("\n\n").map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </div>

        <p className="border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
          Data: CT Data Collaborative, 2024 American Community Survey 5-Year Estimates. The voice is computer-generated.
        </p>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" size="sm" onClick={handleCopy}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button size="sm" onClick={() => setOpen(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
