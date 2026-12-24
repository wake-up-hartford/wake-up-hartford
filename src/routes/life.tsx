import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import headerPhoto from "@/assets/photos/header-life.webp";
import { DarkHeader } from "@/components/DarkHeader";
import { siteUrl } from "@/lib/site";
import { plainError } from "@/lib/plain-error";
import { translator, type Lang } from "@/lib/spanish";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronLeft,
  ChevronRight,
  Home as HomeIcon,
  Utensils,
  Heart,
  Briefcase,
  CreditCard,
  Scale,
  Shield,
  Users,
  Lock,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  FileText,
} from "lucide-react";
import { useMemo, useState, useEffect, type ComponentType } from "react";
import { BackLink } from "@/components/BackLink";
import { AppShell } from "@/components/AppShell";
import { CrisisHelp } from "@/components/CrisisHelp";
import { crisisItems, mentionsSelfHarm, type CrisisId } from "@/lib/crisis-help";
import { clearSurveyAnswers, readSurveyAnswers, saveSurveyAnswers } from "@/lib/survey-answers";
import { ScriptWord } from "@/components/ScriptWord";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { generateStabilizationPlan } from "@/lib/stabilization-plan.functions";
import { trackEvent } from "@/lib/track-event";

export const Route = createFileRoute("/life")({
  head: () => ({
    meta: [
      { title: "Your Life — Build Your Plan | Wake Up Hartford" },
      {
        name: "description",
        content:
          "A confidential first step toward building your personal stability plan.",
      },
      { property: "og:title", content: "Your Life — Build Your Plan | Wake Up Hartford" },
      { property: "og:description", content: "A confidential first step toward building your personal stability plan." },
      { property: "og:url", content: siteUrl("/life") },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "canonical", href: siteUrl("/life") },
    ],
  }),
  component: LifePage,
});

/* ---------- Survey schema ---------- */

type QType = "single" | "multi";
type Question = {
  id: string;
  text: string;
  type: QType;
  options: string[];
  /** Answers that mark this area as needing attention soon. Any answer not listed counts as stable. */
  moderate?: string[];
  /** Answers that mark this area as urgent. */
  high?: string[];
  maxSelect?: number;
  /** Answers that show crisis help right away, and which help. */
  crisis?: Record<string, CrisisId>;
};
type Section = {
  id: string;
  name: string;
  /** One plain line under the name on the area picker. */
  blurb: string;
  icon: ComponentType<{ className?: string }>;
  /** Tailwind gradient classes (from / to) */
  gradient: string;
  /** ring/text accent class (text-) */
  accentText: string;
  /** soft tint background */
  tint: string;
  /** css color value for inline */
  color: string;
  questions: Question[];
};

const SECTIONS: Section[] = [
  {
    id: "housing",
    name: "Housing",
    blurb: "A safe, steady place to live, rent or repairs",
    icon: HomeIcon,
    gradient: "from-accent to-primary",
    accentText: "text-card-foreground",
    tint: "bg-accent/10",
    color: "var(--accent)",
    questions: [
      {
        id: "h1",
        type: "single",
        text: "Where are you living right now?",
        options: [
          "In a home I own or rent, and it feels stable",
          "In a home I rent, but I'm worried about losing it",
          "With family or friends for now",
          "In a shelter or transitional housing",
          "I don't have a place to stay",
        ],
        moderate: ["In a home I rent, but I'm worried about losing it", "With family or friends for now"],
        high: ["In a shelter or transitional housing", "I don't have a place to stay"],
        crisis: { "I don't have a place to stay": "shelter" },
      },
      {
        id: "h2",
        type: "single",
        text: "Could you lose your home in the next 30 days?",
        options: [
          "No",
          "Maybe. I'm behind on rent or mortgage",
          "Yes. I have an eviction notice or have to leave soon",
        ],
        moderate: ["Maybe. I'm behind on rent or mortgage"],
        high: ["Yes. I have an eviction notice or have to leave soon"],
      },
      {
        id: "h3",
        type: "multi",
        text: "What housing help would make a difference?",
        options: [
          "Help paying rent or mortgage",
          "Finding a new place to live",
          "Emergency shelter",
          "Housing vouchers or subsidized housing",
          "Repairs or unsafe conditions",
          "Nothing right now",
        ],
        moderate: [
          "Help paying rent or mortgage",
          "Finding a new place to live",
          "Housing vouchers or subsidized housing",
          "Repairs or unsafe conditions",
        ],
        high: ["Emergency shelter"],
        crisis: { "Emergency shelter": "shelter" },
      },
    ],
  },
  {
    id: "food",
    name: "Food",
    blurb: "Having enough to eat",
    icon: Utensils,
    gradient: "from-gold to-pink",
    accentText: "text-card-foreground",
    tint: "bg-gold/10",
    color: "var(--gold)",
    questions: [
      {
        id: "f1",
        type: "single",
        text: "In the past month, has your household had enough to eat?",
        options: [
          "Yes, always",
          "Mostly, but sometimes we skip meals to save money",
          "We often worry about running out",
          "Often we don't have enough",
        ],
        moderate: ["Mostly, but sometimes we skip meals to save money", "We often worry about running out"],
        high: ["Often we don't have enough"],
      },
      {
        id: "f2",
        type: "multi",
        text: "Do you get any food help now?",
        options: [
          "SNAP (food stamps)",
          "Food pantry or food bank",
          "WIC",
          "School meals program",
          "None",
          "I'm not sure what's out there",
        ],
      },
    ],
  },
  {
    id: "health",
    name: "Health",
    blurb: "Physical or mental health, or health insurance",
    icon: Heart,
    gradient: "from-pink to-primary",
    accentText: "text-card-foreground",
    tint: "bg-pink/10",
    color: "var(--pink)",
    questions: [
      {
        id: "he1",
        type: "single",
        text: "Do you have health insurance?",
        options: [
          "Yes, through work",
          "Yes, HUSKY (Medicaid) or Medicare",
          "Yes, through Access Health CT",
          "No, and I pay out of pocket",
          "No, and I put off care because of the cost",
        ],
        moderate: ["No, and I pay out of pocket"],
        high: ["No, and I put off care because of the cost"],
      },
      {
        id: "he2",
        type: "multi",
        text: "Are there health needs you haven't been able to take care of?",
        options: [
          "Physical health or a long-term condition",
          "Mental health or stress",
          "Help with alcohol or drug use",
          "Dental care",
          "Vision care",
          "Medicines I can't afford",
          "None right now",
        ],
        moderate: [
          "Physical health or a long-term condition",
          "Mental health or stress",
          "Help with alcohol or drug use",
          "Dental care",
          "Vision care",
          "Medicines I can't afford",
        ],
        crisis: { "Mental health or stress": "support" },
      },
      {
        id: "he3",
        type: "single",
        text: "How soon do you need care?",
        options: [
          "It can wait",
          "In the next few months",
          "In the next few weeks",
          "Right away",
        ],
        moderate: ["In the next few months"],
        high: ["In the next few weeks", "Right away"],
      },
    ],
  },
  {
    id: "income",
    name: "Income",
    blurb: "A job or enough money coming in",
    icon: Briefcase,
    gradient: "from-primary to-accent",
    accentText: "text-card-foreground",
    tint: "bg-primary/10",
    color: "var(--primary)",
    questions: [
      {
        id: "i1",
        type: "single",
        text: "Where does most of your money come from right now?",
        options: [
          "A full-time job",
          "A part-time job",
          "My own business or gig work",
          "Benefits like SSI, SSDI or unemployment",
          "No income right now",
        ],
        high: ["No income right now"],
      },
      {
        id: "i2",
        type: "single",
        text: "Is your income enough to cover the basics?",
        options: [
          "Yes, and it's steady",
          "It goes up and down, but I get by",
          "Often not enough for the basics",
          "I have no income right now",
        ],
        moderate: ["Often not enough for the basics"],
        high: ["I have no income right now"],
      },
      {
        id: "i3",
        type: "multi",
        text: "What makes it hard to work or earn more?",
        options: [
          "No reliable ride",
          "Childcare",
          "A disability or health condition",
          "A criminal record",
          "I need training or a credential",
          "Immigration status",
          "Nothing right now",
        ],
        moderate: [
          "No reliable ride",
          "Childcare",
          "A disability or health condition",
          "A criminal record",
          "I need training or a credential",
          "Immigration status",
        ],
      },
    ],
  },
  {
    id: "debt",
    name: "Debt",
    blurb: "Bills or money you owe",
    icon: CreditCard,
    gradient: "from-accent to-primary",
    accentText: "text-card-foreground",
    tint: "bg-accent/10",
    color: "var(--accent)",
    questions: [
      {
        id: "d1",
        type: "single",
        text: "How are you doing with debt and bills?",
        options: [
          "I can keep up",
          "It's stressful, but I'm keeping up",
          "I'm falling behind",
          "I'm facing collections, a lawsuit or wage garnishment",
        ],
        moderate: ["It's stressful, but I'm keeping up"],
        high: ["I'm falling behind", "I'm facing collections, a lawsuit or wage garnishment"],
      },
      {
        id: "d2",
        type: "multi",
        text: "What kinds of debt do you have?",
        options: [
          "Medical bills",
          "Credit card debt",
          "Student loans",
          "Back rent or utilities",
          "Car loan or repossession",
          "Tax debt",
          "Back child support",
          "Payday loans",
          "No significant debt",
        ],
      },
      {
        id: "d3",
        type: "single",
        text: "Has debt made it harder to rent a home, get a job or get services?",
        options: ["No", "A little", "Yes, a lot"],
        moderate: ["A little"],
        high: ["Yes, a lot"],
      },
    ],
  },
  {
    id: "legal",
    name: "Legal",
    blurb: "Court, a record, immigration or other legal problems",
    icon: Scale,
    gradient: "from-gold to-pink",
    accentText: "text-card-foreground",
    tint: "bg-gold/10",
    color: "var(--gold)",
    questions: [
      {
        id: "l1",
        type: "multi",
        text: "Are you dealing with any of these?",
        options: [
          "A criminal record or open charges",
          "Eviction or housing court",
          "Custody or family court",
          "An immigration case",
          "Debt lawsuits or collections",
          "Appealing a denied benefit",
          "Domestic violence or restraining order",
          "None of these",
        ],
        moderate: [
          "A criminal record or open charges",
          "Custody or family court",
          "An immigration case",
          "Debt lawsuits or collections",
          "Appealing a denied benefit",
        ],
        high: ["Eviction or housing court", "Domestic violence or restraining order"],
        crisis: { "Domestic violence or restraining order": "abuse" },
      },
      {
        id: "l2",
        type: "single",
        text: "Can you get legal help?",
        options: [
          "I don't need legal help",
          "Yes, I have a lawyer",
          "I've used free legal aid before",
          "No, I can't afford a lawyer",
          "I didn't know free legal help exists",
        ],
        moderate: ["No, I can't afford a lawyer", "I didn't know free legal help exists"],
      },
    ],
  },
  {
    id: "safety",
    name: "Safety",
    blurb: "Feeling safe at home or in your neighborhood",
    icon: Shield,
    gradient: "from-pink to-primary",
    accentText: "text-card-foreground",
    tint: "bg-pink/10",
    color: "var(--pink)",
    questions: [
      {
        id: "s1",
        type: "single",
        text: "Do you feel safe where you live?",
        options: [
          "Yes",
          "Mostly, but I have some worries",
          "No, I don't feel safe at home",
          "I'm in danger right now",
        ],
        moderate: ["Mostly, but I have some worries"],
        high: ["No, I don't feel safe at home", "I'm in danger right now"],
        crisis: { "No, I don't feel safe at home": "abuse", "I'm in danger right now": "danger" },
      },
      {
        id: "s2",
        type: "multi",
        text: "If not, what makes you feel unsafe?",
        options: [
          "Someone at home is hurting or threatening me",
          "Violence in the neighborhood",
          "Unsafe conditions in the building",
          "Someone is stalking or harassing me",
          "I feel safe",
        ],
        moderate: ["Violence in the neighborhood", "Unsafe conditions in the building"],
        high: ["Someone at home is hurting or threatening me", "Someone is stalking or harassing me"],
        crisis: {
          "Someone at home is hurting or threatening me": "abuse",
          "Someone is stalking or harassing me": "abuse",
        },
      },
    ],
  },
  {
    id: "support",
    name: "Community",
    blurb: "People to count on, or caring for others",
    icon: Users,
    gradient: "from-primary to-accent",
    accentText: "text-card-foreground",
    tint: "bg-primary/10",
    color: "var(--primary)",
    questions: [
      {
        id: "su1",
        type: "single",
        text: "Who can you count on when things get hard?",
        options: [
          "Family or friends I can rely on",
          "A few people, but not much help",
          "I'm mostly on my own",
          "No one right now",
        ],
        moderate: ["A few people, but not much help", "I'm mostly on my own", "No one right now"],
      },
      {
        id: "su2",
        type: "single",
        text: "Are you caring for anyone?",
        options: [
          "No",
          "Yes, children under 18",
          "Yes, an older adult or an adult with a disability",
          "Yes, both",
        ],
      },
      {
        id: "su3",
        type: "multi",
        text: "What matters most to you right now?",
        maxSelect: 3,
        options: [
          "A stable place to live",
          "Enough food",
          "Health or mental health care",
          "Steady income or a job",
          "Getting debt under control",
          "Sorting out a legal problem",
          "Feeling safe",
          "Support and connection",
        ],
      },
    ],
  },
];

type Answers = Record<string, string[]>;

/** Which crisis help these answers call for. */
function crisisFor(questions: Question[], answers: Answers): CrisisId[] {
  return questions.flatMap((q) => (answers[q.id] ?? []).flatMap((a) => q.crisis?.[a] ?? []));
}

const ALL_QUESTIONS = SECTIONS.flatMap((s) => s.questions);
const AREA_IDS = SECTIONS.map((s) => s.id);

// Asked before everything else, on its own screen. Spanish shows the survey,
// crisis help, results and plan in Spanish (src/lib/spanish.ts), and puts
// Spanish-speaking programs first. Answers are still saved in English.
const LANGUAGE_ID = "a2";
const SPANISH = "Sí, en español";
const LANGUAGE_OPTIONS = ["No, English is fine", SPANISH];
const languageOf = (answers: Answers): Lang => (answers[LANGUAGE_ID]?.[0] === SPANISH ? "es" : "en");

// Asked at the end of every survey. They change which programs the plan
// suggests: Hartford County gets Hartford Navigator's local listings, and no
// reliable ride adds transportation help. Not scored and not an area on the
// picker.
const ABOUT_YOU: Section = {
  id: "about",
  name: "About you",
  blurb: "",
  icon: Sparkles,
  gradient: "from-primary to-pink",
  accentText: "text-card-foreground",
  tint: "bg-primary/10",
  color: "var(--primary)",
  questions: [
    {
      id: "a1",
      type: "single",
      text: "Do you live in Hartford County?",
      options: ["Yes", "No", "Not sure"],
    },
    {
      id: "a3",
      type: "single",
      text: "How do you usually get around?",
      options: ["I have a car", "Bus or walking", "I don't have a reliable ride"],
    },
  ],
};
const SURVEY_QUESTIONS = [...ALL_QUESTIONS, ...ABOUT_YOU.questions];

/** What the Language and About you answers mean for the plan. */
function aboutYou(answers: Answers) {
  const one = (id: string) => (answers[id] ?? [])[0];
  return {
    // "Not sure" counts as Hartford: most people using this site live there.
    county: one("a1") === "No" ? "Other" : "Hartford",
    language: languageOf(answers),
    transport: (
      { "I have a car": "car", "Bus or walking": "bus", "I don't have a reliable ride": "none" } as const
    )[one("a3") ?? "Bus or walking"] ?? "bus",
  };
}

// People first pick the areas where life is hard, and we ask only about those.
// Everyone also gets these, whatever they pick: one safety question, so crisis
// help can't be missed, and two about support and caregiving, which shape
// every plan.
const ALWAYS_ASKED = new Set(["s1", "su1", "su2"]);

// "What matters most to you right now?" Its options are one per area, in the
// same order as SECTIONS. Asked only when someone picks more than 3 areas,
// and then only with the areas they picked.
const PRIORITY_ID = "su3";
const PRIORITY_OPTIONS = ALL_QUESTIONS.find((q) => q.id === PRIORITY_ID)!.options;

type Step = { section: Section; question: Question };

/** The questions to ask, in order, for the areas they picked. */
function surveySteps(areas: string[], answers: Answers): Step[] {
  const picked = new Set(areas);
  const steps: Step[] = [];
  for (const section of SECTIONS) {
    for (const question of section.questions) {
      let ask = picked.has(section.id) || ALWAYS_ASKED.has(question.id);
      if (question.id === "s2") {
        // Ask what makes them feel unsafe if they picked Safety or said they don't feel safe.
        const safe = answers.s1 ?? [];
        ask = picked.has("safety") || (safe.length > 0 && !safe.includes("Yes"));
      }
      if (question.id === PRIORITY_ID) {
        if (areas.length <= 3) continue;
        steps.push({
          section,
          question: {
            ...question,
            text: "Which of these matter most to you right now?",
            options: question.options.filter((_, i) => picked.has(AREA_IDS[i])),
          },
        });
        continue;
      }
      if (ask) steps.push({ section, question });
    }
  }
  for (const question of ABOUT_YOU.questions) steps.push({ section: ABOUT_YOU, question });
  return steps;
}

/** Their language choice, if it's one of the options. */
function keepLanguage(answers: Answers): Answers {
  const pick = answers[LANGUAGE_ID]?.[0];
  return pick && LANGUAGE_OPTIONS.includes(pick) ? { [LANGUAGE_ID]: [pick] } : {};
}

/** Only the answers to questions we asked, so a changed pick can't leave old answers behind. */
function askedAnswers(areas: string[], answers: Answers): Answers {
  const out: Answers = keepLanguage(answers);
  for (const { question } of surveySteps(areas, answers)) {
    const kept = (answers[question.id] ?? []).filter((a) => question.options.includes(a));
    if (kept.length > 0) out[question.id] = kept;
  }
  return out;
}

/** What matters most: their pick when they chose more than 3 areas, otherwise every area they chose. */
function prioritiesFor(areas: string[], answers: Answers): string[] {
  if (areas.length > 3) return answers[PRIORITY_ID] ?? [];
  return areas.map((id) => PRIORITY_OPTIONS[AREA_IDS.indexOf(id)]).filter(Boolean);
}

/** Keep only saved answers that still match a question's options, so old wording can't slip through. */
function keepCurrentAnswers(saved: Answers): Answers {
  const out: Answers = keepLanguage(saved);
  for (const q of SURVEY_QUESTIONS) {
    const kept = (saved[q.id] ?? []).filter((a) => q.options.includes(a));
    if (kept.length > 0) out[q.id] = kept;
  }
  return out;
}

/* ---------- Top component ---------- */

type Stage = "intro" | "language" | "areas" | "survey" | "summary";

function LifePage() {
  const [stage, setStage] = useState<Stage>("intro");
  const [answers, setAnswers] = useState<Answers>({});
  const [areas, setAreas] = useState<string[]>([]);
  const { user, loading: authLoading } = useAuth({ ensureAnonymous: true });
  const [restored, setRestored] = useState(false);

  // Restore in-progress survey after returning from /auth.
  useEffect(() => {
    if (restored) return;
    if (typeof window === "undefined") return;
    try {
      const raw = readSurveyAnswers();
      if (raw) {
        const parsed = JSON.parse(raw) as { answers?: Answers; areas?: string[]; stage?: Stage };
        if (parsed.answers) setAnswers(keepCurrentAnswers(parsed.answers));
        // Saved before the area picker existed: they were answering every area.
        const savedAreas = Array.isArray(parsed.areas) ? parsed.areas.filter((a) => AREA_IDS.includes(a)) : AREA_IDS;
        setAreas(savedAreas);
        // Saved before the language question came first: ask it, and keep their other answers.
        if (parsed.stage && parsed.stage !== "intro" && !keepLanguage(parsed.answers ?? {})[LANGUAGE_ID]) setStage("language");
        else if (parsed.stage) setStage(parsed.stage === "summary" || parsed.stage === "survey" ? (savedAreas.length > 0 ? parsed.stage : "areas") : parsed.stage);
      }
    } catch {
      // ignore
    }
    setRestored(true);
  }, [restored]);

  // Persist survey state so auth round-trips don't lose progress.
  useEffect(() => {
    if (!restored || typeof window === "undefined") return;
    if (stage === "intro" && Object.keys(answers).length === 0 && areas.length === 0) {
      clearSurveyAnswers();
      return;
    }
    saveSurveyAnswers(JSON.stringify({ answers, areas, stage }));
  }, [answers, areas, stage, restored]);



  const language = languageOf(answers);
  const t = translator(language);

  return (
    <AppShell>
      {/* Tells screen readers which language to read. */}
      <div lang={stage === "intro" ? undefined : language}>
      {stage === "intro" && (
        <div className="-mt-4 mb-2 flex"><BackLink to="/" className="" /></div>
      )}
      {stage === "summary" && (
        <button
          type="button"
          onClick={() => setStage("intro")}
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> {t("Back to Your Life")}
        </button>
      )}

      {stage === "intro" && <IntroScreen onBegin={() => setStage("language")} />}
      {stage === "language" && (
        <LanguageScreen
          picked={answers[LANGUAGE_ID]?.[0]}
          onPick={(option) => setAnswers((prev) => ({ ...prev, [LANGUAGE_ID]: [option] }))}
          onBack={() => setStage("intro")}
          onContinue={() => setStage("areas")}
        />
      )}
      {stage === "areas" && (
        <AreasScreen
          initial={areas}
          lang={language}
          onBack={() => setStage("language")}
          onContinue={(picked) => {
            setAreas(picked);
            trackEvent("life_survey_areas", { areas: picked.join(","), count: picked.length });
            setStage("survey");
          }}
        />
      )}
      {stage === "survey" && (
        <SurveyScreen
          areas={areas}
          answers={answers}
          setAnswers={setAnswers}
          onBack={() => setStage("areas")}
          onFinish={() => setStage("summary")}
        />
      )}
      {stage === "summary" && (
        <SummaryScreen
          areas={areas}
          answers={answers}
          onRestart={() => {
            setAnswers({});
            setAreas([]);
            setStage("intro");
          }}
        />
      )}

      {stage === "intro" && (
        <Link
          to="/plans"
          className="tool-card mt-5 flex items-center gap-3 rounded-xl bg-card px-4 py-3 transition active:scale-[0.99]"
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary-deep">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[15px] leading-tight text-card-foreground">My plans</p>
            <p className="text-[12px] text-card-foreground/70">Stabilization plans you've created.</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      )}
      </div>
    </AppShell>
  );
}


/* ---------- Intro ---------- */

function IntroScreen({ onBegin }: { onBegin: () => void }) {
  return (
    <div>
      <DarkHeader label="Your life" photo={headerPhoto}>
      <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight sm:text-4xl">
        Build Your Path to
        <span className="block font-script text-4xl normal-case leading-none text-pink sm:text-5xl">
          <ScriptWord>Stability</ScriptWord>
        </span>
      </h1>
      <p className="mt-3 text-[13px] leading-snug text-foreground/80">
        <strong className="font-semibold text-foreground">Hard times aren't a personal failing. Many are built into where we live.</strong> Pick the parts of life that are hard right now, answer a few questions about them, and get a free 30-day plan with Hartford help that fits your life. No sign-in needed.
      </p>
      </DarkHeader>

      <div className="pop-card pop-pink mt-6 rounded-2xl bg-card p-4">
        <h2 className="font-display text-base leading-tight text-card-foreground">What you'll get</h2>
        <ul className="mt-2 space-y-1.5 text-[13px] text-card-foreground">
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>A plan made for your situation</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>Real Hartford and Connecticut resources</span>
          </li>
          <li className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span>Steps you can start this week</span>
          </li>
        </ul>
      </div>

      <button
        onClick={onBegin}
        className="pop-btn mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-pink px-5 py-4 font-display text-[18px] font-bold uppercase tracking-wide text-primary-foreground transition-transform active:scale-[0.99]"
      >
        Start My Plan <ArrowRight className="h-5 w-5" />
      </button>
      <p lang="es" className="mt-2 text-center text-[14px] font-semibold text-foreground">
        También en español
      </p>
      <p className="mt-4 text-[13px] leading-relaxed text-foreground/80">
        <strong className="font-semibold text-foreground">Sharing this phone or computer?</strong> To remove your answers and everything else from this device, choose Start over in the menu. It can't clear your browser history.
      </p>

      <div className="pop-card pop-orange mt-6 rounded-2xl bg-card p-5">
        <h2 className="font-display text-lg leading-tight text-card-foreground">
          Your plan can cover 8 areas of life
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-card-foreground">
          {"\n"}
        </p>
        <div className="mt-4 grid grid-cols-4 gap-y-4 gap-x-2">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.id} className="flex flex-col items-center gap-1.5">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-pop-border text-primary-foreground"
                  style={{ backgroundColor: s.color }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[12px] font-semibold text-card-foreground">
                  {s.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="pop-card pop-purple mt-6 flex items-start gap-3 rounded-2xl bg-plum p-4 text-plum-foreground">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-plum-foreground/80" />
        <div>
          <h2 className="mb-1 font-display text-[16px] font-semibold text-plum-foreground">Trust</h2>
          <p className="text-[15px] leading-relaxed">
            Your answers and plan aren't public. Google's Gemini AI uses your answers to write your plan. We never sell your information. You must be 18 or older to make a plan. Read our{" "}
            <Link to="/privacy" className="underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link to="/terms" className="underline">
              Terms of Use
            </Link>
            .
          </p>
        </div>
      </div>

    </div>
  );
}




/* ---------- Language ---------- */

function LanguageScreen({
  picked,
  onPick,
  onBack,
  onContinue,
}: {
  picked: string | undefined;
  onPick: (option: string) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const t = translator(picked === SPANISH ? "es" : "en");

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <div>
      <h1 className="mb-4 font-display text-[24px] font-extrabold leading-tight text-foreground">
        <span lang="en" className="block">Would you like this in Spanish?</span>
        <span lang="es" className="mt-1 block">¿Quieres verlo en español?</span>
      </h1>
      <div className="space-y-1.5">
        {LANGUAGE_OPTIONS.map((option) => (
          <OptionButton
            key={option}
            label={option}
            lang={option === SPANISH ? "es" : "en"}
            selected={picked === option}
            single
            color="var(--primary)"
            onClick={() => onPick(option)}
          />
        ))}
      </div>
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="pop-btn flex items-center gap-1 rounded-full bg-card px-4 py-3 text-[14px] font-semibold text-card-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> {t("Back")}
        </button>
        <button
          type="button"
          onClick={onContinue}
          disabled={!picked}
          className="pop-btn flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-[14px] font-bold text-primary-foreground transition-all disabled:opacity-60"
        >
          {t("Continue")} <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/* ---------- Area picker ---------- */

// Empty check boxes and circles: a darker edge and a soft inner shadow, so
// people can see there's something to tap before they pick it.
const EMPTY_BOX = {
  borderColor: "color-mix(in oklab, var(--card-foreground) 38%, transparent)",
  backgroundColor: "var(--card)",
  boxShadow: "inset 0 1px 2px rgb(0 0 0 / 0.15)",
};

function AreasScreen({
  initial,
  lang,
  onBack,
  onContinue,
}: {
  initial: string[];
  lang: Lang;
  onBack: () => void;
  onContinue: (areas: string[]) => void;
}) {
  const t = translator(lang);
  const [picked, setPicked] = useState<string[]>(initial);
  const toggle = (id: string) =>
    setPicked((cur) => (cur.includes(id) ? cur.filter((a) => a !== id) : [...cur, id]));
  // Keep the areas in survey order, whatever order they were tapped in.
  const inOrder = AREA_IDS.filter((id) => picked.includes(id));

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <div>
      <h1 className="font-display text-[24px] font-extrabold leading-tight text-foreground">
        {t("Which of these are hard for you right now?")}
      </h1>
      <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
        {t("Pick all that apply. We'll only ask about those, plus a few short questions about safety and support that we ask everyone.")}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-2">
        {SECTIONS.map((s) => {
          const Icon = s.icon;
          const isSel = picked.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              role="checkbox"
              aria-checked={isSel}
              onClick={() => toggle(s.id)}
              className="relative flex min-w-0 flex-col items-start gap-1.5 rounded-sm border bg-card p-3 text-left transition-colors"
              style={
                isSel
                  ? { backgroundColor: `color-mix(in oklab, ${s.color} 12%, var(--card))`, borderColor: s.color }
                  : { borderColor: "color-mix(in oklab, var(--pop-border) 25%, transparent)" }
              }
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-pop-border text-primary-foreground"
                style={{ backgroundColor: s.color }}
              >
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold leading-tight text-card-foreground">{t(s.name)}</span>
                <span className="block text-[13px] leading-snug text-card-foreground/75">{t(s.blurb)}</span>
              </span>
              <span
                className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded border-2"
                style={isSel ? { borderColor: s.color, backgroundColor: s.color } : EMPTY_BOX}
              >
                {isSel && <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground" strokeWidth={3} aria-hidden />}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="pop-btn flex items-center gap-1 rounded-full bg-card px-4 py-3 text-[14px] font-semibold text-card-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> {t("Back")}
        </button>
        <button
          type="button"
          onClick={() => onContinue(inOrder)}
          disabled={inOrder.length === 0}
          className="pop-btn flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-[14px] font-bold text-primary-foreground transition-all disabled:opacity-60"
        >
          {t("Continue")} <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => onContinue(AREA_IDS)}
        className="mt-4 w-full text-center text-[14px] font-semibold text-primary-deep underline hover:no-underline dark:text-foreground"
      >
        {t("Not sure? Answer questions about all 8 areas")}
      </button>
    </div>
  );
}

/* ---------- Survey ---------- */

function OptionButton({
  label,
  lang,
  selected,
  single,
  color,
  onClick,
}: {
  label: string;
  lang?: Lang;
  selected: boolean;
  /** Pick one (a circle) or several (a box). */
  single: boolean;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      lang={lang}
      onClick={onClick}
      className={`group flex w-full items-center gap-3 rounded-sm border px-3.5 py-2 text-left transition-all ${
        selected ? "border-transparent shadow-soft" : "border-pop-border/25 bg-card"
      }`}
      style={
        selected
          ? { backgroundColor: `color-mix(in oklab, ${color} 12%, var(--card))`, borderColor: color }
          : undefined
      }
      onMouseEnter={(e) => {
        if (!selected) {
          e.currentTarget.style.backgroundColor = color;
          e.currentTarget.style.borderColor = color;
        }
      }}
      onMouseLeave={(e) => {
        if (!selected) {
          e.currentTarget.style.backgroundColor = "";
          e.currentTarget.style.borderColor = "";
        }
      }}
    >
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center border-2 ${
          single ? "rounded-full" : "rounded"
        } group-hover:border-primary-foreground`}
        style={selected ? { borderColor: color, backgroundColor: color } : EMPTY_BOX}
      >
        {selected && <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground" strokeWidth={3} />}
      </span>
      <span className="text-[14px] leading-snug text-card-foreground group-hover:text-plum">{label}</span>
    </button>
  );
}

function SurveyScreen({
  areas,
  answers,
  setAnswers,
  onBack,
  onFinish,
}: {
  areas: string[];
  answers: Answers;
  setAnswers: (fn: (prev: Answers) => Answers) => void;
  onBack: () => void;
  onFinish: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const language = languageOf(answers);
  const t = translator(language);

  useEffect(() => {
    trackEvent("life_survey_start");
  }, []);

  // The list can grow or shrink as they answer (the safety follow-up), so keep the place in range.
  const steps = useMemo(() => surveySteps(areas, answers), [areas, answers]);
  const idx = Math.min(stepIdx, steps.length - 1);
  const { section, question } = steps[idx];
  const Icon = section.icon;
  const sectionIds = [...new Set(steps.map((st) => st.section.id))];
  const inSection = steps.filter((st) => st.section.id === section.id);
  const questionIdx = inSection.findIndex((st) => st.question.id === question.id);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [idx]);

  const isLastQuestion = idx === steps.length - 1;
  const totalQuestions = steps.length;
  const answeredCount = idx;
  const pct = Math.round((answeredCount / totalQuestions) * 100);

  const selected = answers[question.id] ?? [];
  const canContinue = selected.length > 0;

  const toggle = (opt: string) => {
    if (question.type === "single") {
      // Pick or change the answer; the survey moves on only when they press Continue.
      setAnswers((prev) => ({ ...prev, [question.id]: [opt] }));
      return;
    }
    setAnswers((prev) => {
      const cur = prev[question.id] ?? [];
      if (cur.includes(opt))
        return { ...prev, [question.id]: cur.filter((o) => o !== opt) };
      if (question.maxSelect && cur.length >= question.maxSelect) return prev;
      return { ...prev, [question.id]: [...cur, opt] };
    });
  };

  const goBack = () => {
    if (idx === 0) return onBack();
    setStepIdx(idx - 1);
  };

  const goNext = () => {
    if (isLastQuestion) return onFinish();
    setStepIdx(idx + 1);
  };

  return (
    <div>

      {/* Progress */}
      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between font-semibold uppercase tracking-wider">
          <span className="text-[13px] text-foreground">
            {t("Question {n} of {total}", { n: answeredCount + 1, total: totalQuestions })}
          </span>
          <span className="text-[11px] text-muted-foreground">{pct}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full border border-pop-border/20 bg-secondary">
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${pct}%`, background: section.color }}
          />
        </div>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {t("Section {n} of {total}", { n: sectionIds.indexOf(section.id) + 1, total: sectionIds.length })} · {t(section.name)}
        </p>
      </div>


      {/* Category badge */}
      <div className="mb-4 inline-flex items-center gap-2.5 rounded-full border-[1.5px] border-pop-border bg-card px-4 py-2.5">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full text-primary-foreground"
          style={{ backgroundColor: section.color }}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className={`text-[15px] font-semibold ${section.accentText}`}>
          {t(section.name)}
        </span>
        <span className="text-[12px] font-semibold text-card-foreground">
          · {t("Q{n} of {total}", { n: questionIdx + 1, total: inSection.length })}
        </span>
      </div>

      <h2 className="mb-1 font-display text-[19px] leading-snug text-foreground">
        {t(question.text)}
      </h2>
      <p className="mb-4 text-[12px] font-medium uppercase tracking-wider text-muted-foreground">
        {question.type === "single"
          ? t("Select one")
          : question.maxSelect
            ? t("Select up to {n}", { n: question.maxSelect })
            : t("Select all that apply")}
      </p>

      <div className="space-y-1.5">
        {question.options.map((opt) => (
          <OptionButton
            key={opt}
            label={t(opt)}
            selected={selected.includes(opt)}
            single={question.type === "single"}
            color={section.color}
            onClick={() => toggle(opt)}
          />
        ))}
      </div>

      {/* Always on the page, so screen readers announce the help when it appears. */}
      <div aria-live="polite">
        <CrisisHelp items={crisisItems(crisisFor([question], answers), language)} lang={language} className="mt-4" />
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={goBack}
          className="pop-btn flex items-center gap-1 rounded-full bg-card px-4 py-3 text-[14px] font-semibold text-card-foreground disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> {t("Back")}
        </button>
        <button
          onClick={goNext}
          disabled={!canContinue}
          className="pop-btn flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-[14px] font-bold text-primary-foreground transition-all disabled:opacity-60"
        >
          {isLastQuestion ? t("See My Plan") : t("Continue")} <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      {question.type === "multi" && (
        <button
          type="button"
          onClick={() => {
            setAnswers((prev) => ({ ...prev, [question.id]: [] }));
            goNext();
          }}
          className="mt-3 w-full text-center text-[13px] text-muted-foreground underline hover:text-foreground"
        >
          {t("Skip this question")}
        </button>
      )}

    </div>
  );
}

/* ---------- Summary ---------- */

function scoreSection(section: Section, answers: Answers): "high" | "moderate" | "stable" {
  let level: "high" | "moderate" | "stable" = "stable";
  for (const q of section.questions) {
    for (const a of answers[q.id] ?? []) {
      if (q.high?.includes(a)) return "high";
      if (q.moderate?.includes(a)) level = "moderate";
    }
  }
  return level;
}

function SummaryScreen({
  areas,
  answers: allAnswers,
  onRestart,
}: {
  areas: string[];
  answers: Answers;
  onRestart: () => void;
}) {
  const answers = useMemo(() => askedAnswers(areas, allAnswers), [areas, allAnswers]);
  const priorities = prioritiesFor(areas, answers);
  const language = languageOf(answers);
  const t = translator(language);

  // Areas with no answers weren't asked about, so they aren't "doing OK": we just don't know.
  const asked = SECTIONS.filter((s) => s.questions.some((q) => (answers[q.id] ?? []).length > 0));
  const notPicked = SECTIONS.filter((s) => !asked.includes(s));

  const order = { high: 0, moderate: 1, stable: 2 } as const;
  const ranked = asked
    .map((s) => ({ s, score: scoreSection(s, answers) }))
    .sort((a, b) => order[a.score] - order[b.score]);

  return (
    <div>
      <ol aria-label={t("Your plan progress")} className="mb-6 grid grid-cols-2 gap-2 text-center text-[12px] leading-snug">
        <li className="border-b-4 border-purple pb-3 text-foreground">
          <CheckCircle2 aria-hidden="true" className="mx-auto mb-1 h-5 w-5 text-purple" />
          <span className="font-semibold">{t("1. Your answers")}</span>
          <span className="mt-1 block text-muted-foreground">{t("Done")}</span>
        </li>
        <li aria-current="step" className="border-b-4 border-pink pb-3 text-foreground">
          <FileText aria-hidden="true" className="mx-auto mb-1 h-5 w-5 text-pink" />
          <span className="font-semibold">{t("2. Your 30-Day Plan")}</span>
          <span className="mt-1 block text-muted-foreground">{t("Next step")}</span>
        </li>
      </ol>
      <div className="mb-6 text-center">
        <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight sm:text-4xl">
          {t("Your focus")}
          <span className="block font-script text-4xl normal-case leading-none text-pink sm:text-5xl">
            <ScriptWord>{t("Areas")}</ScriptWord>
          </span>
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">{t("Here's what you told us, sorted by what needs help first.")}</strong> {t("When you're ready, make your free 30-day plan at the bottom of this page.")}
        </p>
      </div>

      <CrisisHelp items={crisisItems(crisisFor(ALL_QUESTIONS, answers), language)} lang={language} />

      {/* One card: what matters most, then each area by how soon it needs help. */}
      <div className="pop-card pop-purple mb-5 divide-y divide-border rounded-2xl bg-card px-4 text-card-foreground">
        {priorities.length > 0 && (
          <div className="py-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-card-foreground/70">
              {t("What matters most to you")}
            </p>
            <ul className="space-y-1.5">
              {priorities.map((p) => (
                <li key={p} className="flex items-start gap-2 text-[15px] font-semibold">
                  <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  <span>{t(p)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {(["high", "moderate", "stable"] as const).map((level) => {
          const items = ranked.filter((r) => r.score === level);
          if (items.length === 0) return null;
          const group =
            level === "high"
              ? { label: "Needs help now", dot: "bg-destructive" }
              : level === "moderate"
                ? { label: "Needs attention soon", dot: "bg-warning" }
                : { label: "Doing OK for now", dot: "bg-success" };
          return (
            <div key={level} className="py-4">
              <div className="mb-3 flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${group.dot}`} />
                <span className="text-[11px] font-semibold uppercase tracking-wider">{t(group.label)}</span>
                <span className="text-[11px] font-semibold">· {items.length}</span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {items.map(({ s }) => {
                  const Icon = s.icon;
                  return (
                    <div key={s.id} className="flex items-center gap-2">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-pop-border text-primary-foreground"
                        style={{ backgroundColor: s.color }}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-[15px] font-semibold leading-tight">{t(s.name)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        {notPicked.length > 0 && (
          <p className="py-3 text-[13px] text-card-foreground/75">
            <span className="font-semibold text-card-foreground">{t("Areas you didn't pick:")}</span>{" "}
            {notPicked.map((s) => t(s.name)).join(", ")}. {t("Your plan won't cover these.")}
          </p>
        )}
      </div>


      <div className="mb-5">
        <PlanGenerator
          skipped={notPicked.map((s) => s.id)}
          scores={Object.fromEntries(ranked.map(({ s, score }) => [s.id, score === "high" ? "high" : score === "moderate" ? "moderate" : "stable"]))}
          priorities={priorities}
          answers={answers}
        />
      </div>

      <button
        onClick={() => {
          if (window.confirm(t("Start over? Your answers will be cleared."))) onRestart();
        }}
        className="pop-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-card px-5 py-3 text-[14px] font-semibold text-card-foreground"
      >
        {t("Start over")} <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

/* ---------- Plan generator ---------- */

function PlanGenerator({
  scores,
  priorities,
  answers,
  skipped,
}: {
  scores: Record<string, "high" | "moderate" | "stable">;
  skipped: string[];
  priorities: string[];
  answers: Answers;
}) {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const genFn = useServerFn(generateStabilizationPlan);

  const [worry, setWorry] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return null;

  const worryNeedsSupport = mentionsSelfHarm(worry);
  const language = languageOf(answers);
  const t = translator(language);
  const crisis: CrisisId[] = [...crisisFor(ALL_QUESTIONS, answers), ...(worryNeedsSupport ? (["support"] as const) : [])];

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await genFn({
        data: {
          survey: { scores, priorities, skipped },
          // What they picked, by question, so the plan can match specific needs.
          answers: ALL_QUESTIONS
            .filter((q) => (answers[q.id] ?? []).length > 0)
            .map((q) => ({ question: q.text, answers: answers[q.id] })),
          crisis: [...new Set(crisis)],
          followup: { ...aboutYou(answers), worry },
        },
      });
      clearSurveyAnswers(); // the plan has what they need now
      nav({ to: "/plan/$planId", params: { planId: result.planId } });
    } catch (err) {
      setError(t(plainError(err, "We couldn't make your plan.")));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="tailor-plan" className="pop-card pop-cyan mb-5 scroll-mt-20 rounded-2xl bg-card p-5">
      <h2 className="font-display text-[18px] leading-tight text-card-foreground">
        {t("Step 2: Make your plan")}
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-card-foreground/70">
        {t("No sign-in needed.")}
      </p>

      <div className="mt-4 space-y-4">
        <div>
          <Label htmlFor="biggest-worry">{t("What worries you most right now? (optional)")}</Label>
          <textarea id="biggest-worry" value={worry} onChange={(e) => setWorry(e.target.value)} rows={2} maxLength={280}
            placeholder={t("e.g. My landlord said I have to be out by the 30th.")}
            className="input" />
          <div aria-live="polite">
            {worryNeedsSupport && !error && <CrisisHelp items={crisisItems(["support"], language)} lang={language} className="mt-3" />}
          </div>
        </div>

        {error && (
          <>
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[12px] text-destructive">{error}</p>
            {/* No plan, so repeat the help here instead of leaving them with only an error. */}
            <CrisisHelp items={crisisItems(crisis, language)} lang={language} className="" />
          </>
        )}

        <Button onClick={handleGenerate} disabled={busy}
          className="pop-btn flex h-auto w-full items-center justify-center gap-2 whitespace-normal rounded-full bg-pink px-5 py-4 font-display text-[18px] font-bold text-primary-foreground hover:bg-orange transition-transform active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60">
          {busy ? t("Building your plan…") : (<><Sparkles className="h-5 w-5" /> {t("Make my 30-day plan")}</>)}
        </Button>
        <p className="text-center text-[12px] text-card-foreground/70">
          {t("Your plan is made by AI, then it's yours to use.")}
        </p>
        {busy && <p className="text-center text-[12px] text-card-foreground/70">{t("This takes about 10 seconds.")}</p>}
      </div>
    </div>
  );
}

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wide text-card-foreground/70">{children}</label>;
}
