import { useState } from "react";
import { BookOpen, Check, ChevronDown, Copy } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ListenButton } from "@/components/ListenButton";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/lib/language";
import { neighborhoodStory, storyAudioPath } from "@/lib/neighborhood-stories";

// The neighborhood's story in a box that opens on the page, with a button to
// hear it read aloud. Closed at first so the numbers below stay in view.
export function NeighborhoodStory({ neighborhood }: { neighborhood: string }) {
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
    <Collapsible className="pop-card pop-purple mb-5 mt-4 bg-card text-card-foreground">
      <CollapsibleTrigger className="group flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <BookOpen aria-hidden="true" className="h-5 w-5 shrink-0 text-primary-deep" />
        <span className="flex-1 font-display text-[15px] font-bold leading-snug">Read or Listen to Neighborhood's Story</span>
        <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t border-border px-4 pb-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ListenButton
              text={story}
              cacheKey={audio}
              audioUrl={audio}
              language={language}
              className="pop-btn h-auto rounded-sm bg-pink px-4 py-2.5 text-sm font-bold text-primary-foreground hover:text-primary-foreground"
            />
            <LanguageToggle />
          </div>

          <div lang={language} className="mt-4 space-y-3 text-[15px] leading-relaxed text-card-foreground/90">
            {story.split("\n\n").map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>

          <div className="mt-4 flex items-end justify-between gap-3 border-t border-border pt-3">
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Data: CT Data Collaborative, 2024 American Community Survey 5-Year Estimates. The voice is computer-generated.
            </p>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
            >
              {copied ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : <Copy aria-hidden="true" className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
