// Spanish for the Your Life survey, its results page and the 30-day plan page.
//
// The key is the exact English on the page. If you reword the English, change
// the key here too, or people will see that line in English (the dev console
// warns about it). Survey answers are always saved in English, because scoring,
// crisis help and program matching depend on that wording: Spanish only changes
// what people see. Crisis messages are in crisis-help.ts.
//
// Write to people as "tú", and never guess whether they're a man or a woman.

import type { CrisisLang } from "@/lib/crisis-help";

export type Lang = CrisisLang;

const ES: Record<string, string> = {
  // Buttons and progress
  Back: "Atrás",
  Continue: "Continuar",
  "See My Plan": "Ver mi plan",
  "Skip this question": "Omitir esta pregunta",
  "Question {n} of {total}": "Pregunta {n} de {total}",
  "Section {n} of {total}": "Sección {n} de {total}",
  "Q{n} of {total}": "P{n} de {total}",
  "Select one": "Elige una respuesta",
  "Select up to {n}": "Elige hasta {n}",
  "Select all that apply": "Elige todas las que correspondan",

  // Picking areas
  "Which of these are hard for you right now?": "¿Cuáles de estas cosas te resultan difíciles ahora?",
  "Pick all that apply. We'll only ask about those, plus a few short questions about safety and support that we ask everyone.":
    "Elige todas las que correspondan. Solo te preguntaremos sobre esas, además de unas preguntas cortas sobre seguridad y apoyo que les hacemos a todas las personas.",
  "Not sure? Answer questions about all 8 areas": "¿No sabes cuáles? Responde preguntas sobre las 8 áreas",
  Housing: "Vivienda",
  "A safe, steady place to live, rent or repairs": "Un lugar seguro y estable donde vivir, renta o reparaciones",
  Food: "Comida",
  "Having enough to eat": "Tener suficiente para comer",
  Health: "Salud",
  "Physical or mental health, or health insurance": "Salud física o mental, o seguro médico",
  Income: "Ingresos",
  "A job or enough money coming in": "Un trabajo o suficiente dinero",
  Debt: "Deudas",
  "Bills or money you owe": "Cuentas o dinero que debes",
  Legal: "Asuntos legales",
  "Court, a record, immigration or other legal problems":
    "Tribunal, antecedentes penales, inmigración u otros problemas legales",
  Safety: "Seguridad",
  "Feeling safe at home or in your neighborhood": "Sentirte a salvo en tu casa o en tu vecindario",
  Community: "Comunidad",
  "People to count on, or caring for others": "Personas con quienes contar, o cuidar a otras personas",
  "About you": "Sobre ti",

  // Housing
  "Where are you living right now?": "¿Dónde vives ahora?",
  "In a home I own or rent, and it feels stable": "En una vivienda propia o rentada, y mi situación es estable",
  "In a home I rent, but I'm worried about losing it": "En una vivienda que rento, pero me preocupa perderla",
  "With family or friends for now": "Con familiares o amistades por ahora",
  "In a shelter or transitional housing": "En un refugio o vivienda de transición",
  "I don't have a place to stay": "No tengo dónde quedarme",
  "Could you lose your home in the next 30 days?": "¿Podrías perder tu vivienda en los próximos 30 días?",
  No: "No",
  "Maybe. I'm behind on rent or mortgage": "Tal vez. Debo pagos atrasados de la renta o la hipoteca",
  "Yes. I have an eviction notice or have to leave soon": "Sí. Tengo un aviso de desalojo o tengo que irme pronto",
  "What housing help would make a difference?": "¿Qué ayuda con la vivienda te serviría más?",
  "Help paying rent or mortgage": "Ayuda para pagar la renta o la hipoteca",
  "Finding a new place to live": "Encontrar otro lugar donde vivir",
  "Emergency shelter": "Refugio de emergencia",
  "Housing vouchers or subsidized housing": "Vales de vivienda o vivienda subsidiada",
  "Repairs or unsafe conditions": "Reparaciones o condiciones peligrosas",
  "Nothing right now": "Nada por ahora",

  // Food
  "In the past month, has your household had enough to eat?":
    "En el último mes, ¿han tenido suficiente para comer en tu hogar?",
  "Yes, always": "Sí, siempre",
  "Mostly, but sometimes we skip meals to save money":
    "Casi siempre, pero a veces nos saltamos comidas para ahorrar dinero",
  "We often worry about running out": "Muchas veces nos preocupa que se acabe la comida",
  "Often we don't have enough": "Muchas veces no tenemos suficiente",
  "Do you get any food help now?": "¿Recibes alguna ayuda para la comida ahora?",
  "SNAP (food stamps)": "SNAP (cupones de alimentos)",
  "Food pantry or food bank": "Despensa o banco de alimentos",
  WIC: "WIC",
  "School meals program": "Programa de comidas escolares",
  None: "Ninguna",
  "I'm not sure what's out there": "No sé qué ayuda hay",

  // Health
  "Do you have health insurance?": "¿Tienes seguro médico?",
  "Yes, through work": "Sí, por el trabajo",
  "Yes, HUSKY (Medicaid) or Medicare": "Sí, HUSKY (Medicaid) o Medicare",
  "Yes, through Access Health CT": "Sí, por medio de Access Health CT",
  "No, and I pay out of pocket": "No, y pago de mi bolsillo",
  "No, and I put off care because of the cost": "No, y dejo la atención médica para después por el costo",
  "Are there health needs you haven't been able to take care of?":
    "¿Tienes necesidades de salud que no has podido atender?",
  "Physical health or a long-term condition": "Salud física o una enfermedad crónica",
  "Mental health or stress": "Salud mental o estrés",
  "Help with alcohol or drug use": "Ayuda con el consumo de alcohol o drogas",
  "Dental care": "Atención dental",
  "Vision care": "Atención de la vista",
  "Medicines I can't afford": "Medicinas que no puedo pagar",
  "None right now": "Ninguna por ahora",
  "How soon do you need care?": "¿Qué tan pronto necesitas atención?",
  "It can wait": "Puedo esperar",
  "In the next few months": "En los próximos meses",
  "In the next few weeks": "En las próximas semanas",
  "Right away": "De inmediato",

  // Income
  "Where does most of your money come from right now?": "¿De dónde viene la mayor parte de tu dinero ahora?",
  "A full-time job": "Un trabajo de tiempo completo",
  "A part-time job": "Un trabajo de medio tiempo",
  "My own business or gig work": "Mi propio negocio o trabajos por encargo",
  "Benefits like SSI, SSDI or unemployment": "Beneficios como SSI, SSDI o desempleo",
  "No income right now": "No tengo ingresos ahora",
  "Is your income enough to cover the basics?": "¿Te alcanza el dinero para lo básico?",
  "Yes, and it's steady": "Sí, y es estable",
  "It goes up and down, but I get by": "Sube y baja, pero me las arreglo",
  "Often not enough for the basics": "Muchas veces no me alcanza para lo básico",
  "I have no income right now": "No tengo ingresos ahora",
  "What makes it hard to work or earn more?": "¿Qué te dificulta trabajar o ganar más?",
  "No reliable ride": "No tengo transporte confiable",
  Childcare: "El cuidado de niños",
  "A disability or health condition": "Una discapacidad o un problema de salud",
  "A criminal record": "Antecedentes penales",
  "I need training or a credential": "Necesito capacitación o un certificado",
  "Immigration status": "Mi estatus migratorio",

  // Debt
  "How are you doing with debt and bills?": "¿Cómo te va con las deudas y las cuentas?",
  "I can keep up": "Puedo pagar a tiempo",
  "It's stressful, but I'm keeping up": "Me causa estrés, pero voy pagando",
  "I'm falling behind": "Me estoy atrasando",
  "I'm facing collections, a lawsuit or wage garnishment":
    "Tengo cobros de una agencia, una demanda o un embargo de salario",
  "What kinds of debt do you have?": "¿Qué tipos de deudas tienes?",
  "Medical bills": "Cuentas médicas",
  "Credit card debt": "Deudas de tarjetas de crédito",
  "Student loans": "Préstamos estudiantiles",
  "Back rent or utilities": "Renta o servicios públicos atrasados",
  "Car loan or repossession": "Préstamo de auto, o me quitaron el auto por falta de pago",
  "Tax debt": "Deuda de impuestos",
  "Back child support": "Manutención de hijos atrasada",
  "Payday loans": "Préstamos de día de pago",
  "No significant debt": "No tengo deudas importantes",
  "Has debt made it harder to rent a home, get a job or get services?":
    "¿Las deudas te han dificultado rentar una vivienda, conseguir trabajo u obtener servicios?",
  "A little": "Un poco",
  "Yes, a lot": "Sí, mucho",

  // Legal
  "Are you dealing with any of these?": "¿Tienes alguna de estas situaciones?",
  "A criminal record or open charges": "Antecedentes penales o cargos pendientes",
  "Eviction or housing court": "Desalojo o tribunal de vivienda",
  "Custody or family court": "Custodia o tribunal de familia",
  "An immigration case": "Un caso de inmigración",
  "Debt lawsuits or collections": "Demandas por deudas o agencias de cobro",
  "Appealing a denied benefit": "Apelar un beneficio que me negaron",
  "Domestic violence or restraining order": "Violencia doméstica u orden de restricción",
  "None of these": "Ninguna de estas",
  "Can you get legal help?": "¿Puedes conseguir ayuda legal?",
  "I don't need legal help": "No necesito ayuda legal",
  "Yes, I have a lawyer": "Sí, tengo abogado",
  "I've used free legal aid before": "Ya he usado ayuda legal gratuita",
  "No, I can't afford a lawyer": "No, no puedo pagar un abogado",
  "I didn't know free legal help exists": "No sabía que existe ayuda legal gratuita",

  // Safety
  "Do you feel safe where you live?": "¿Te sientes a salvo donde vives?",
  Yes: "Sí",
  "Mostly, but I have some worries": "Casi siempre, pero tengo algunas preocupaciones",
  "No, I don't feel safe at home": "No, no me siento a salvo en mi casa",
  "I'm in danger right now": "Estoy en peligro ahora mismo",
  "If not, what makes you feel unsafe?": "Si no, ¿por qué no te sientes a salvo?",
  "Someone at home is hurting or threatening me": "Alguien en casa me hace daño o me amenaza",
  "Violence in the neighborhood": "Violencia en el vecindario",
  "Unsafe conditions in the building": "Condiciones peligrosas en el edificio",
  "Someone is stalking or harassing me": "Alguien me acosa o me persigue",
  "I feel safe": "Me siento a salvo",

  // Community
  "Who can you count on when things get hard?": "¿Con quién puedes contar cuando las cosas se ponen difíciles?",
  "Family or friends I can rely on": "Familiares o amistades en quienes confío",
  "A few people, but not much help": "Algunas personas, pero no me ayudan mucho",
  "I'm mostly on my own": "Casi siempre me las arreglo por mi cuenta",
  "No one right now": "Nadie por ahora",
  "Are you caring for anyone?": "¿Cuidas a alguien?",
  "Yes, children under 18": "Sí, a menores de 18 años",
  "Yes, an older adult or an adult with a disability":
    "Sí, a una persona mayor o a una persona adulta con discapacidad",
  "Yes, both": "Sí, en ambos casos",
  "What matters most to you right now?": "¿Qué es lo más importante para ti ahora?",
  "Which of these matter most to you right now?": "¿Cuáles de estas cosas son las más importantes para ti ahora?",
  "A stable place to live": "Un lugar estable donde vivir",
  "Enough food": "Suficiente comida",
  "Health or mental health care": "Atención médica o de salud mental",
  "Steady income or a job": "Ingresos estables o un trabajo",
  "Getting debt under control": "Controlar las deudas",
  "Sorting out a legal problem": "Resolver un problema legal",
  "Feeling safe": "Sentirme a salvo",
  "Support and connection": "Apoyo y conexión con otras personas",

  // About you
  "Do you live in Hartford County?": "¿Vives en el condado de Hartford?",
  "Not sure": "No sé",
  "How do you usually get around?": "¿Cómo te mueves normalmente?",
  "I have a car": "Tengo auto",
  "Bus or walking": "En autobús o a pie",
  "I don't have a reliable ride": "No tengo transporte confiable",

  // Results page
  "Back to Your Life": "Volver a Your Life",
  "Your plan progress": "El progreso de tu plan",
  "1. Your answers": "1. Tus respuestas",
  Done: "Listo",
  "2. Your 30-Day Plan": "2. Tu plan de 30 días",
  "Next step": "Siguiente paso",
  "Your focus": "Tus áreas",
  Areas: "Prioritarias",
  "Here's what you told us, sorted by what needs help first.":
    "Esto es lo que nos dijiste, en orden de lo que necesita ayuda primero.",
  "When you're ready, make your free 30-day plan at the bottom of this page.":
    "Cuando quieras, crea tu plan gratuito de 30 días al final de esta página.",
  "What matters most to you": "Lo más importante para ti",
  "Needs help now": "Necesita ayuda ahora",
  "Needs attention soon": "Necesita atención pronto",
  "Doing OK for now": "Va bien por ahora",
  "Areas you didn't pick:": "Áreas que no elegiste:",
  "Your plan won't cover these.": "Tu plan no las incluirá.",
  "Start over": "Empezar de nuevo",
  "Start over? Your answers will be cleared.": "¿Empezar de nuevo? Se borrarán tus respuestas.",
  "Step 2: Make your plan": "Paso 2: Crea tu plan",
  "No sign-in needed.": "No necesitas iniciar sesión.",
  "What worries you most right now? (optional)": "¿Qué es lo que más te preocupa ahora? (opcional)",
  "e.g. My landlord said I have to be out by the 30th.":
    "Por ejemplo: Me dijeron que tengo que dejar mi apartamento antes del día 30.",
  "Make my 30-day plan": "Crear mi plan de 30 días",
  "Building your plan…": "Creando tu plan…",
  "Your plan is made by AI, then it's yours to use.":
    "La inteligencia artificial crea tu plan, y luego es tuyo para usarlo.",
  "This takes about 10 seconds.": "Esto tarda unos 10 segundos.",
  "We couldn't make your plan. Please refresh the page and try again.":
    "No pudimos crear tu plan. Actualiza la página e inténtalo de nuevo.",
  "This feature is very busy today. Please try again tomorrow.":
    "Hoy hay mucha demanda de esta función. Inténtalo de nuevo mañana.",
  "You've reached today's limit for this feature. Please try again tomorrow.":
    "Llegaste al límite de hoy para esta función. Inténtalo de nuevo mañana.",
  "You've made several plans today. Please try again tomorrow, or open one of your saved plans.":
    "Ya creaste varios planes hoy. Inténtalo de nuevo mañana o abre uno de tus planes guardados.",
  "Too many requests. Please try again in a minute.": "Hay demasiadas solicitudes. Inténtalo de nuevo en un minuto.",

  // Plan page
  "Back to Your Plans": "Volver a tus planes",
  "Your 30-Day Plan": "Tu plan de 30 días",
  "Made {date}": "Creado el {date}",
  "{done} of {total} steps done": "{done} de {total} pasos completados",
  "One step at a time. You don't have to do it all at once.":
    "Un paso a la vez. No tienes que hacer todo de una vez.",
  "Check off each step when it's done. Change a week's date if you need more time.":
    "Marca cada paso cuando lo completes. Cambia la fecha de una semana si necesitas más tiempo.",
  "Week {week}": "Semana {week}",
  "{done}/{total} done": "{done}/{total} completados",
  Show: "Mostrar",
  Hide: "Ocultar",
  "Due {date}": "Para el {date}",
  "Edit due date for week {week}": "Cambiar la fecha de la semana {week}",
  "Due date:": "Fecha:",
  Reset: "Restablecer",
  "Call {phone}": "Llama al {phone}",
  "Visit their website": "Visita su sitio web",
  "Some listings may have changed; check Hartford Navigator for current details.":
    "Es posible que algunos datos hayan cambiado; consulta Hartford Navigator para ver la información actual.",
  "Save this plan": "Guardar este plan",
  "Sign in or create a free account to come back to it on any phone or computer.":
    "Inicia sesión o crea una cuenta gratis para volver a verlo en cualquier teléfono o computadora.",
  "Share your plan": "Comparte tu plan",
  "Share with a family member, case manager or advocate who can help you follow through.":
    "Compártelo con un familiar, una persona encargada de tu caso o alguien que pueda ayudarte a cumplirlo.",
  Text: "Mensaje de texto",
  Email: "Correo electrónico",
  "Preparing PDF…": "Preparando el PDF…",
  "My 30-day plan": "Mi plan de 30 días",
  "Here's my 30-day plan from Wake Up Hartford. Can you help me follow through?":
    "Este es mi plan de 30 días de Wake Up Hartford. ¿Me ayudas a cumplirlo?",
  "I'll send you the PDF.": "Te enviaré el PDF.",
  "I've downloaded my plan as a PDF; please attach it to this email if it wasn't added automatically.":
    "Descargué mi plan en PDF. Si no se agregó automáticamente, adjúntalo a este correo.",
  "Print this plan": "Imprimir este plan",
  "Go to my profile": "Ir a mi perfil",

  // Area labels on plan steps
  housing: "vivienda",
  food: "comida",
  health: "salud",
  income: "ingresos",
  debt: "deudas",
  legal: "legal",
  safety: "seguridad",
  support: "comunidad",

  // Only in the PDF
  "Progress: {done} of {total} steps done": "Progreso: {done} de {total} pasos completados",
  "No steps for this week.": "No hay pasos para esta semana.",
  "Resource:": "Recurso:",
  "Phone:": "Teléfono:",
  "Website:": "Sitio web:",
  "Made with Wake Up Hartford ({site}), a free tool from the NAACP Greater Hartford Branch.":
    "Creado con Wake Up Hartford ({site}), una herramienta gratuita de la NAACP Greater Hartford Branch.",
};

/** Gives a function that shows English text in the person's language, filling in any {names}. */
export function translator(lang: Lang = "en") {
  return (english: string, values: Record<string, string | number> = {}): string => {
    if (lang === "es" && !(english in ES) && import.meta.env?.DEV) console.warn("No Spanish for:", english);
    const text = lang === "es" ? (ES[english] ?? english) : english;
    return text.replace(/\{(\w+)\}/g, (whole, name) => String(values[name] ?? whole));
  };
}

export type Translate = ReturnType<typeof translator>;

/** For dates: "December 24, 2026" or "24 de diciembre de 2026". */
export const dateLocale = (lang: Lang = "en") => (lang === "es" ? "es-US" : "en-US");
