import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { siteUrl } from "@/lib/site";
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

/** Keep only saved answers that still match a question's options, so old wording can't slip through. */
function keepCurrentAnswers(saved: Answers): Answers {
  const out: Answers = {};
  for (const section of SECTIONS) {
    for (const q of section.questions) {
      const kept = (saved[q.id] ?? []).filter((a) => q.options.includes(a));
      if (kept.length > 0) out[q.id] = kept;
    }
  }
  return out;
}

/* ---------- Top component ---------- */

function LifePage() {
  const [stage, setStage] = useState<"intro" | "survey" | "summary">("intro");
  const [answers, setAnswers] = useState<Answers>({});
  const { user, loading: authLoading } = useAuth({ ensureAnonymous: true });
  const [restored, setRestored] = useState(false);

  // Restore in-progress survey after returning from /auth.
  useEffect(() => {
    if (restored) return;
    if (typeof window === "undefined") return;
    try {
      const raw = readSurveyAnswers();
      if (raw) {
        const parsed = JSON.parse(raw) as { answers?: Answers; stage?: "intro" | "survey" | "summary" };
        if (parsed.answers) setAnswers(keepCurrentAnswers(parsed.answers));
        if (parsed.stage) setStage(parsed.stage);
      }
    } catch {
      // ignore
    }
    setRestored(true);
  }, [restored]);

  // Persist survey state so auth round-trips don't lose progress.
  useEffect(() => {
    if (!restored || typeof window === "undefined") return;
    if (stage === "intro" && Object.keys(answers).length === 0) {
      clearSurveyAnswers();
      return;
    }
    saveSurveyAnswers(JSON.stringify({ answers, stage }));
  }, [answers, stage, restored]);



  return (
    <AppShell quickLeave>
      {stage === "intro" && (
        <BackLink to="/dashboard" />
      )}
      {stage === "summary" && (
        <button
          type="button"
          onClick={() => setStage("intro")}
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> Back to Your Life
        </button>
      )}

      {stage === "intro" && <IntroScreen onBegin={() => setStage("survey")} />}
      {stage === "survey" && (
        <SurveyScreen
          answers={answers}
          setAnswers={setAnswers}
          onBack={() => setStage("intro")}
          onFinish={() => setStage("summary")}
        />
      )}
      {stage === "summary" && (
        <SummaryScreen
          answers={answers}
          onRestart={() => {
            setAnswers({});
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


    </AppShell>
  );
}


/* ---------- Intro ---------- */

function IntroScreen({ onBegin }: { onBegin: () => void }) {
  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight sm:text-4xl">
        Build Your Path to
        <span className="block font-script text-4xl normal-case leading-none text-pink sm:text-5xl">
          <ScriptWord>Stability</ScriptWord>
        </span>
      </h1>
      <p className="mt-3 text-[13px] leading-snug text-foreground/80">
        <strong className="font-semibold text-foreground">Hard times aren't a personal failing. Many are built into where we live.</strong> Answer a few questions, about 5 to 8 minutes, and get a free 30-day plan with Hartford help that fits your life. No sign-in needed.
      </p>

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
        Click to Start Survey <ArrowRight className="h-5 w-5" />
      </button>
      <p className="mt-4 text-[13px] leading-relaxed text-foreground/80">
        <strong className="font-semibold text-foreground">Sharing this phone or computer?</strong> Tap Leave page at the top at any time. It clears your survey answers and opens Google. It can't clear your browser history or delete a plan you made. To remove everything from this device, choose Start over in the menu.
      </p>

      <div className="pop-card pop-orange mt-6 rounded-2xl bg-card p-5">
        <h2 className="font-display text-lg leading-tight text-card-foreground">
          Survey covers 8 areas of life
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
            Only you can see your answers and plan. Google's Gemini AI uses them to write your plan. We never sell your information.
          </p>
        </div>
      </div>

    </div>
  );
}




/* ---------- Survey ---------- */

function SurveyScreen({
  answers,
  setAnswers,
  onBack,
  onFinish,
}: {
  answers: Answers;
  setAnswers: (fn: (prev: Answers) => Answers) => void;
  onBack: () => void;
  onFinish: () => void;
}) {
  const [sectionIdx, setSectionIdx] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);

  useEffect(() => {
    trackEvent("life_survey_start");
  }, []);


  const section = SECTIONS[sectionIdx];
  const question = section.questions[questionIdx];
  const Icon = section.icon;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [sectionIdx, questionIdx]);

  const isLastQuestion =
    sectionIdx === SECTIONS.length - 1 &&
    questionIdx === section.questions.length - 1;

  const totalQuestions = SECTIONS.reduce((n, s) => n + s.questions.length, 0);
  const answeredCount = SECTIONS.slice(0, sectionIdx).reduce(
    (n, s) => n + s.questions.length,
    0,
  ) + questionIdx;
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
    if (sectionIdx === 0 && questionIdx === 0) {
      onBack();
      return;
    }
    if (questionIdx > 0) setQuestionIdx(questionIdx - 1);
    else if (sectionIdx > 0) {
      const prev = SECTIONS[sectionIdx - 1];
      setSectionIdx(sectionIdx - 1);
      setQuestionIdx(prev.questions.length - 1);
    }
  };

  const goNext = () => {
    if (isLastQuestion) return onFinish();
    if (questionIdx < section.questions.length - 1) setQuestionIdx(questionIdx + 1);
    else {
      setSectionIdx(sectionIdx + 1);
      setQuestionIdx(0);
    }
  };




  return (
    <div>

      {/* Progress */}
      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between font-semibold uppercase tracking-wider">
          <span className="text-[13px] text-foreground">
            Question {answeredCount + 1} of {totalQuestions}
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
          Section {sectionIdx + 1} of {SECTIONS.length} · {section.name}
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
          {section.name}
        </span>
        <span className="text-[12px] font-semibold text-card-foreground">
          · Q{questionIdx + 1} of {section.questions.length}
        </span>
      </div>

      <h2 className="mb-1 font-display text-[19px] leading-snug text-foreground">
        {question.text}
      </h2>
      <p className="mb-4 text-[12px] font-medium uppercase tracking-wider text-muted-foreground">
        {question.type === "single"
          ? "Select one"
          : question.maxSelect
            ? `Select up to ${question.maxSelect}`
            : "Select all that apply"}
      </p>

      <div className="space-y-1.5">
        {question.options.map((opt) => {
          const isSel = selected.includes(opt);
          return (
            <button
              key={opt}
              onClick={() => toggle(opt)}
              className={`group flex w-full items-center gap-3 rounded-xl border px-3.5 py-2 text-left transition-all ${
                isSel
                  ? "border-transparent shadow-soft"
                  : "border-pop-border/25 bg-card"
              }`}
              style={
                isSel
                  ? {
                      backgroundColor: `color-mix(in oklab, ${section.color} 12%, var(--card))`,
                      borderColor: section.color,
                    }
                  : undefined
              }
              onMouseEnter={(e) => {
                if (!isSel) {
                  e.currentTarget.style.backgroundColor = section.color;
                  e.currentTarget.style.borderColor = section.color;
                }
              }}
              onMouseLeave={(e) => {
                if (!isSel) {
                  e.currentTarget.style.backgroundColor = "";
                  e.currentTarget.style.borderColor = "";
                }
              }}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center border-2 ${
                  question.type === "single" ? "rounded-full" : "rounded"
                } group-hover:border-primary-foreground`}
                style={{
                  borderColor: isSel ? section.color : "var(--border)",
                  backgroundColor: isSel ? section.color : "transparent",
                }}
              >
                {isSel && (
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary-foreground" strokeWidth={3} />
                )}
              </span>
              <span className="text-[14px] leading-snug text-card-foreground group-hover:text-plum">{opt}</span>
            </button>
          );
        })}
      </div>

      {/* Always on the page, so screen readers announce the help when it appears. */}
      <div aria-live="polite">
        <CrisisHelp items={crisisItems(crisisFor([question], answers))} className="mt-4" />
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={goBack}
          className="pop-btn flex items-center gap-1 rounded-full bg-card px-4 py-3 text-[14px] font-semibold text-card-foreground disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" /> Back
        </button>
        <button
          onClick={goNext}
          disabled={!canContinue}
          className="pop-btn flex flex-1 items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-[14px] font-bold text-primary-foreground transition-all disabled:opacity-60"
        >
          {isLastQuestion ? "Finish Survey" : "Continue"} <ArrowRight className="h-4 w-4" />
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
          Skip this question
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
  answers,
  onRestart,
}: {
  answers: Answers;
  onRestart: () => void;
}) {
  const priorities = answers["su3"] ?? [];


  const ranked = useMemo(() => {
    const order = { high: 0, moderate: 1, stable: 2 } as const;
    return SECTIONS.map((s) => ({ s, score: scoreSection(s, answers) })).sort(
      (a, b) => order[a.score] - order[b.score],
    );
  }, [answers]);

  return (
    <div>
      <ol aria-label="Your plan progress" className="mb-6 grid grid-cols-3 gap-2 text-center text-[12px] leading-snug">
        <li className="border-b-4 border-purple pb-3 text-foreground">
          <CheckCircle2 aria-hidden="true" className="mx-auto mb-1 h-5 w-5 text-purple" />
          <span className="font-semibold">1. Your answers</span>
          <span className="mt-1 block text-muted-foreground">Done</span>
        </li>
        <li aria-current="step" className="border-b-4 border-pink pb-3 text-foreground">
          <Sparkles aria-hidden="true" className="mx-auto mb-1 h-5 w-5 text-pink" />
          <span className="font-semibold">2. A few details</span>
          <span className="mt-1 block text-muted-foreground">Next step</span>
        </li>
        <li className="border-b-4 border-border pb-3 text-muted-foreground">
          <FileText aria-hidden="true" className="mx-auto mb-1 h-5 w-5" />
          <span className="font-semibold">3. Your 30-Day Plan</span>
          <span className="mt-1 block">Up next</span>
        </li>
      </ol>
      <div className="mb-6 text-center">
        <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-tight sm:text-4xl">
          Your focus
          <span className="block font-script text-4xl normal-case leading-none text-pink sm:text-5xl">
            <ScriptWord>Areas</ScriptWord>
          </span>
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">Here's what you told us, sorted by what needs help first.</strong> Next, tell us a little more and we'll make your free 30-day plan.
        </p>
        <Button asChild className="pop-btn mt-4 h-auto whitespace-normal rounded-full bg-pink px-5 py-3 font-bold text-primary-foreground hover:bg-orange">
          <a href="#tailor-plan">Continue to step 2 <ArrowRight className="h-4 w-4" /></a>
        </Button>
      </div>

      <CrisisHelp items={crisisItems(crisisFor(ALL_QUESTIONS, answers))} />

      {priorities.length > 0 && (
        <div className="pop-card pop-purple mb-5 rounded-2xl bg-plum p-4 text-plum-foreground">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-plum-foreground/70">
            What matters most to you
          </p>
          <ul className="space-y-1.5">
            {priorities.map((p) => (
              <li key={p} className="flex items-start gap-2 text-[14px]">
                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-plum-foreground/80" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mb-5 space-y-3">
        {(["high", "moderate", "stable"] as const).map((level) => {
          const items = ranked.filter((r) => r.score === level);
          if (items.length === 0) return null;
          const group =
            level === "high"
              ? { label: "Needs help now", dot: "bg-destructive", text: "text-card-foreground", bg: "bg-card", border: "pop-pink" }
              : level === "moderate"
                ? { label: "Needs attention soon", dot: "bg-warning", text: "text-card-foreground", bg: "bg-card", border: "pop-orange" }
                : { label: "Doing OK for now", dot: "bg-success", text: "text-card-foreground", bg: "bg-card", border: "pop-cyan" };
          return (
            <div key={level} className={`pop-card ${group.border} rounded-2xl bg-card p-4`}>
              <div className="mb-3 flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${group.dot}`} />
                <span className={`text-[11px] font-semibold uppercase tracking-wider ${group.text}`}>
                  {group.label}
                </span>
                <span className={`text-[11px] font-semibold ${group.text}`}>
                  · {items.length}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                {items.map(({ s }) => {
                  const Icon = s.icon;
                  return (
                    <div
                      key={s.id}
                      className="flex items-center gap-2"
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-pop-border text-primary-foreground"
                        style={{ backgroundColor: s.color }}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className={`text-[15px] font-semibold leading-tight ${group.text}`}>
                        {s.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>


      <div className="mb-5">
        <PlanGenerator
          scores={Object.fromEntries(ranked.map(({ s, score }) => [s.id, score === "high" ? "high" : score === "moderate" ? "moderate" : "stable"]))}
          priorities={priorities}
          answers={answers}
        />
      </div>

      <button
        onClick={() => {
          if (window.confirm("Start over? Your answers will be cleared.")) onRestart();
        }}
        className="pop-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-card px-5 py-3 text-[14px] font-semibold text-card-foreground"
      >
        Start over <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

/* ---------- Plan generator ---------- */

type Transport = "car" | "bus" | "walking" | "none";
const BENEFIT_OPTIONS = ["SNAP", "HUSKY/Medicaid", "WIC", "Section 8 or a housing voucher", "Care 4 Kids (child care)", "TFA (cash assistance)"];

function PlanGenerator({
  scores,
  priorities,
  answers,
}: {
  scores: Record<string, "high" | "moderate" | "stable">;
  priorities: string[];
  answers: Answers;
}) {
  const { user, loading } = useAuth();
  const nav = useNavigate();
  const genFn = useServerFn(generateStabilizationPlan);

  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [hours, setHours] = useState(5);
  const [transport, setTransport] = useState<Transport>("bus");
  const [language, setLanguage] = useState("en");
  const [benefits, setBenefits] = useState<string[]>([]);
  const [worry, setWorry] = useState("");
  const [county, setCounty] = useState("Hartford");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) return null;

  const worryNeedsSupport = mentionsSelfHarm(worry);
  const crisis: CrisisId[] = [...crisisFor(ALL_QUESTIONS, answers), ...(worryNeedsSupport ? (["support"] as const) : [])];

  const toggleBenefit = (b: string) => {
    setBenefits((prev) => (prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]));
  };

  const handleGenerate = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await genFn({
        data: {
          survey: { scores, priorities },
          // What they picked, by question, so the plan can match specific needs.
          answers: ALL_QUESTIONS
            .filter((q) => (answers[q.id] ?? []).length > 0)
            .map((q) => ({ question: q.text, answers: answers[q.id] })),
          crisis: [...new Set(crisis)],
          followup: {
            adults,
            children,
            hoursPerWeek: hours,
            transport,
            language,
            benefits,
            worry,
            county,
          },
        },
      });
      clearSurveyAnswers(); // the plan has what they need now
      nav({ to: "/plan/$planId", params: { planId: result.planId } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't generate your plan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="tailor-plan" className="pop-card pop-cyan mb-5 scroll-mt-20 rounded-2xl bg-card p-5">
      <h2 className="font-display text-[18px] leading-tight text-card-foreground">
        Step 2: A few details for your plan
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-card-foreground/70">
        This helps us pick steps and Hartford programs that fit your life. No sign-in needed.
      </p>

      <div className="mt-4 space-y-4">
        <div className="grid grid-cols-2 grid-rows-[auto_auto] gap-x-3">
          <NumberField label="Adults in household" value={adults} setValue={setAdults} min={1} max={10} />
          <NumberField label="Children in household" value={children} setValue={setChildren} min={0} max={10} />
        </div>

        <div>
          <Label>County in CT</Label>
          <select value={county} onChange={(e) => setCounty(e.target.value)} className="input">
            {["Hartford", "New Haven", "Fairfield", "New London", "Litchfield", "Middlesex", "Tolland", "Windham"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <Label>Hours a week you can give this plan: {hours}</Label>
          <input type="range" min={1} max={15} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="w-full accent-primary" />
        </div>

        <div>
          <Label>How you get around</Label>
          <div className="grid grid-cols-2 gap-2">
            {(["car", "bus", "walking", "none"] as Transport[]).map((t) => (
              <button key={t} type="button" onClick={() => setTransport(t)}
                className={`rounded-lg border px-3 py-2 text-[13px] font-medium capitalize ${transport === t ? "border-foreground bg-foreground font-semibold text-background" : "border-border bg-secondary text-secondary-foreground"}`}>
                {t === "none" ? "no reliable ride" : t}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label>Preferred language</Label>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input">
            <option value="en">English</option>
            <option value="es">Spanish</option>
          </select>
        </div>

        <div>
          <Label>Benefits you're already getting (optional)</Label>
          <div className="flex flex-wrap gap-2">
            {BENEFIT_OPTIONS.map((b) => (
              <button key={b} type="button" onClick={() => toggleBenefit(b)}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-medium ${benefits.includes(b) ? "border-foreground bg-foreground font-semibold text-background" : "border-border bg-secondary text-secondary-foreground"}`}>
                {b}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label>What worries you most right now? (optional)</Label>
          <textarea value={worry} onChange={(e) => setWorry(e.target.value)} rows={2} maxLength={280}
            placeholder="e.g. My landlord said I have to be out by the 30th."
            className="input" />
          <div aria-live="polite">
            {worryNeedsSupport && !error && <CrisisHelp items={crisisItems(["support"])} className="mt-3" />}
          </div>
        </div>

        {error && (
          <>
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-[12px] text-destructive">{error}</p>
            {/* No plan, so repeat the help here instead of leaving them with only an error. */}
            <CrisisHelp items={crisisItems(crisis)} className="" />
          </>
        )}

        <Button onClick={handleGenerate} disabled={busy}
          className="pop-btn flex h-auto w-full items-center justify-center gap-2 whitespace-normal rounded-full bg-pink px-5 py-3 text-[14px] font-bold text-primary-foreground hover:bg-orange transition-transform active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60">
          {busy ? "Building your plan…" : (<><Sparkles className="h-4 w-4" /> Make my 30-day plan</>)}
        </Button>
        <p className="text-center text-[12px] text-card-foreground/70">
          Your plan is made by AI, then it's yours to use.
        </p>
        {busy && <p className="text-center text-[12px] text-card-foreground/70">This takes about 10 seconds.</p>}
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="mb-1.5 block text-[12px] font-semibold uppercase tracking-wide text-card-foreground/70">{children}</label>;
}

function NumberField({ label, value, setValue, min, max }: { label: string; value: number; setValue: (n: number) => void; min: number; max: number }) {
  return (
    <div className="row-span-2 grid min-w-0 grid-rows-subgrid">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <button type="button" aria-label={`Decrease ${label}`} onClick={() => setValue(Math.max(min, value - 1))} className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border bg-secondary text-base leading-none text-secondary-foreground hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">−</button>
        <span className="flex-1 text-center text-[15px] font-semibold text-card-foreground" aria-live="polite">{value}</span>
        <button type="button" aria-label={`Increase ${label}`} onClick={() => setValue(Math.min(max, value + 1))} className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border bg-secondary text-base leading-none text-secondary-foreground hover:bg-secondary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">+</button>
      </div>
    </div>
  );
}
