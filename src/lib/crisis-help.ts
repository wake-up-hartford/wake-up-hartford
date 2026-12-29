// Crisis help written by us, not by AI, so it always shows and always has a
// working number. The survey marks which answers need it (see `crisis` in
// src/routes/life.tsx). Check these numbers once a year, along with
// src/data/fixed-resources.ts.
//
// Every message is in English and Spanish. If you change one, change both.
//
// The messages never repeat what a person told us, because someone else may
// see their screen or a printed plan.

import { WARMING_NOTE, WARMING_NOTE_ES, warmingCentersOpen } from "@/lib/shelter-intake";

export type CrisisContact = { name: string; number: string; canText?: boolean };
export type CrisisItem = { note: string; contacts: CrisisContact[] };
export type CrisisFlag = { note: string; hotline: string };
export type CrisisLang = "en" | "es";

const C911: CrisisContact = { name: "911", number: "911" };
const C211: CrisisContact = { name: "211", number: "211" };
const C988: CrisisContact = { name: "988", number: "988", canText: true };
const SAFE_CONNECT: CrisisContact = {
  name: "CT Safe Connect",
  number: "888-774-2900",
  canText: true,
};

export const CRISIS_IDS = ["danger", "abuse", "shelter", "support"] as const;
export type CrisisId = (typeof CRISIS_IDS)[number];

const CRISIS_HELP: Record<CrisisId, CrisisItem> = {
  danger: {
    note: "If you're in danger, call 911 now. If someone is hurting or threatening you, CT Safe Connect can help you plan what to do next. It's free and confidential, day or night.",
    contacts: [C911, SAFE_CONNECT],
  },
  abuse: {
    note: "If someone is hurting, threatening or stalking you, CT Safe Connect can help. It's free and confidential, day or night. If you're in danger, call 911.",
    contacts: [SAFE_CONNECT, C911],
  },
  shelter: {
    note: "If you need a place to stay tonight, call 211. In Connecticut, shelters take new guests only through 211. It's free, day or night.",
    contacts: [C211],
  },
  support: {
    note: "If you're having a hard time or thinking about hurting yourself, call or text 988. It's free and confidential, day or night.",
    contacts: [C988],
  },
};

const CRISIS_NOTES_ES: Record<CrisisId, string> = {
  danger:
    "Si estás en peligro, llama al 911 ahora. Si alguien te está haciendo daño o te amenaza, CT Safe Connect puede ayudarte a planear qué hacer. Es gratis y confidencial, de día o de noche, y te atienden en español.",
  abuse:
    "Si alguien te hace daño, te amenaza o te acosa, CT Safe Connect puede ayudarte. Es gratis y confidencial, de día o de noche, y te atienden en español. Si estás en peligro, llama al 911.",
  shelter:
    "Si necesitas un lugar donde pasar la noche, llama al 211. En Connecticut, los refugios solo reciben a personas nuevas por medio del 211. Es gratis, de día o de noche.",
  support:
    "Si estás pasando por un momento difícil o piensas en hacerte daño, llama al 988 y oprime el 2 para español, o envía la palabra AYUDA por mensaje de texto al 988. Es gratis y confidencial, de día o de noche.",
};

/** The words around the messages, on screen and in the PDF. */
export const CRISIS_WORDS: Record<CrisisLang, { heading: string; call: string; text: string; hotline: string }> = {
  en: { heading: "You can get help right now", call: "Call", text: "Text", hotline: "Hotline" },
  es: { heading: "Puedes recibir ayuda ahora mismo", call: "Llama al", text: "Envía un texto al", hotline: "Línea de ayuda" },
};

/** Our help for these needs, most urgent first, without saying the same thing twice. */
export function crisisItems(ids: Iterable<CrisisId>, lang: CrisisLang = "en"): CrisisItem[] {
  const want = new Set(ids);
  if (want.has("danger")) want.delete("abuse");
  const es = lang === "es";
  return CRISIS_IDS.filter((id) => want.has(id)).map((id) => {
    let note = es ? CRISIS_NOTES_ES[id] : CRISIS_HELP[id].note;
    if (id === "shelter" && warmingCentersOpen()) {
      note += es
        ? ` ${WARMING_NOTE_ES} Llama al 211 para saber si hay espacio, o búscalos en la página Find Help.`
        : ` ${WARMING_NOTE} Call 211 to check for space, or look them up on Find Help.`;
    }
    return { ...CRISIS_HELP[id], note };
  });
}

const SELF_HARM =
  /suicid|kill(ing)? (myself|me\b)|end(ing)? (my life|it all)|(hurt|harm|cut)(ing|ting)? myself|(don'?t|do not|dont) (want to|wanna) (be here|live|be alive|wake up)( any ?more)?(?=\s*([.,;!?]|$|and\b|but\b))|(want|wish)\w* (to die\b|i was dead|i were dead)|better off dead|matarme|quitarme la vida|no quiero (vivir|seguir viviendo)|quiero morir|hacerme daño/i;

/** Spots thoughts of suicide in what someone typed, in case the AI can't. */
export function mentionsSelfHarm(text: string): boolean {
  return SELF_HARM.test(text.replace(/’/g, "'"));
}

const PHONE =
  /(?<!\d)(?:\+?1[-. ]?)?(\(?\d{3}\)?[-. ]?\d{3}[-. ]?\d{4})(?!\d)|(?<!\d)(?:(988)|(911|9-1-1)|(211|2-1-1))(?!\d)/g;

/** The phone numbers named in a plan's hotline text, such as "Call or text 988 (24/7)". */
export function contactsFromText(text: string): CrisisContact[] {
  const found = new Map<string, CrisisContact>();
  for (const [, long, is988, is911] of text.matchAll(PHONE)) {
    let contact: CrisisContact;
    if (long) {
      const d = long.replace(/\D/g, "");
      const number = `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
      contact = number === SAFE_CONNECT.number ? SAFE_CONNECT : { name: "", number };
    } else {
      contact = is988 ? C988 : is911 ? C911 : C211;
    }
    found.set(contact.number, contact);
  }
  return [...found.values()];
}

/** A saved plan's warnings, with working links. With no usable number, we offer 211. */
export function itemsFromFlags(flags: CrisisFlag[]): CrisisItem[] {
  return flags.map(({ note, hotline }) => {
    const contacts = contactsFromText(hotline);
    return { note, contacts: contacts.length > 0 ? contacts : [C211] };
  });
}

const hotlineText = (contacts: CrisisContact[], lang: CrisisLang) =>
  contacts
    .map((c) => (c.name && c.name !== c.number ? `${c.name} ${c.number}` : c.number))
    .join(lang === "es" ? " o " : " or ");

/**
 * The warnings to save with a plan: ours first, then any the AI adds about
 * something else, such as an eviction. AI numbers are kept only if they're one
 * of ours or belong to a program we gave it (`listedPhones`).
 */
export function planCrisisFlags(
  ids: Iterable<CrisisId>,
  aiFlags: CrisisFlag[],
  listedPhones: string[],
  lang: CrisisLang = "en",
): CrisisFlag[] {
  const ours = crisisItems(ids, lang);
  const covered = new Set(ours.flatMap((i) => i.contacts.map((c) => c.number)));
  const known = new Set(
    [C911, C211, C988, SAFE_CONNECT, ...listedPhones.flatMap(contactsFromText)].map(
      (c) => c.number,
    ),
  );
  const extra = aiFlags.flatMap(({ note, hotline }): CrisisItem[] => {
    const usable = contactsFromText(hotline).filter((c) => known.has(c.number));
    const contacts = usable.length > 0 ? usable : [C211];
    // Skip it if we already show every number it has.
    return contacts.every((c) => covered.has(c.number)) ? [] : [{ note, contacts }];
  });
  return [...ours, ...extra].map(({ note, contacts }) => ({
    note,
    hotline: hotlineText(contacts, lang),
  }));
}
