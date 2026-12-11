// The few resources Wake Up Hartford keeps itself. Everything else comes from
// Hartford Navigator (hfdnavigator.com), imported weekly. These are statewide
// hotlines and civic links that Navigator doesn't list. They also keep plans
// useful if the Navigator copy expires.
//
// They rarely change. Check each phone number and link once a year, and drop
// any entry once Hartford Navigator lists it. The NAACP stays either way: it
// runs this app. Where Navigator lists the same name or website, plans and
// Find Help show only this copy.
//
// Ids that match src/data/ct-resources.json (the old list, kept only so plans
// made before December 2026 still show their resources) are reused on purpose.

// The needs a resident can pick on the Find Help page.
export type HelpNeed =
  | "housing"
  | "rent"
  | "legal"
  | "food"
  | "health"
  | "uninsured"
  | "income"
  | "jobs"
  | "education"
  | "youth"
  | "civic";

export type FixedResource = {
  id: string;
  name: string;
  description: string;
  phone?: string;
  url: string;
  hours: string;
  // Where it serves: "Statewide", "Hartford" or "Greater Hartford".
  area: string;
  languages: string[];
  eligibility: string;
  // Stabilization Plan areas it can be suggested for; "general" means every plan.
  planDomains: string[];
  // Find Help needs it shows under.
  helpNeeds: HelpNeed[];
};

export const FIXED_RESOURCES: FixedResource[] = [
  {
    id: "211ct",
    name: "United Way 2-1-1 Connecticut",
    description: "Free, 24/7 help finding shelter, food, rent and utility help, and other local services.",
    phone: "211",
    url: "https://www.211ct.org",
    hours: "24/7",
    area: "Statewide",
    languages: ["en", "es"],
    eligibility: "Anyone in Connecticut.",
    planDomains: ["general"],
    helpNeeds: ["housing", "rent", "food", "income"],
  },
  {
    id: "ct-988",
    name: "988 Suicide & Crisis Lifeline",
    description: "Call or text 988 any time to talk with someone if you're in crisis or worried about someone.",
    phone: "988",
    url: "https://988lifeline.org",
    hours: "24/7",
    area: "Statewide",
    languages: ["en", "es"],
    eligibility: "Anyone in crisis.",
    planDomains: ["health", "safety"],
    helpNeeds: ["health"],
  },
  {
    id: "ct-dv-hotline",
    name: "CT Safe Connect (domestic violence)",
    description: "Free, confidential help by phone, text or chat: safety planning, shelter and advocacy.",
    phone: "888-774-2900",
    url: "https://ctsafeconnect.org",
    hours: "24/7",
    area: "Statewide",
    languages: ["en", "es"],
    eligibility: "Anyone affected by domestic violence.",
    planDomains: ["safety"],
    helpNeeds: ["housing", "legal"],
  },
  {
    id: "ct-sexual-assault",
    name: "Sexual Assault Crisis Line (CT Alliance to End Sexual Violence)",
    description: "Free, confidential support, counseling and help through medical and legal steps.",
    phone: "888-999-5545",
    url: "https://endsexualviolencect.org",
    hours: "24/7",
    area: "Statewide",
    languages: ["en", "es"],
    eligibility: "Anyone affected by sexual violence.",
    planDomains: ["safety", "health"],
    helpNeeds: ["health", "legal"],
  },
  {
    id: "access-health-ct",
    name: "Access Health CT",
    description: "Connecticut's health insurance marketplace, with free help enrolling in a plan or HUSKY.",
    phone: "855-805-4325",
    url: "https://www.accesshealthct.com",
    hours: "Mon–Fri",
    area: "Statewide",
    languages: ["en", "es"],
    eligibility: "Connecticut residents; HUSKY for those who qualify by income.",
    planDomains: ["health"],
    helpNeeds: ["uninsured", "health"],
  },
  {
    id: "ct-bar-lawyer-referral",
    name: "CT Bar Lawyer Referral Service",
    description: "Connects you with a lawyer for a low-cost first meeting when free legal aid can't take your case.",
    phone: "860-525-6052",
    url: "https://ctbar.org",
    hours: "Mon–Fri",
    area: "Statewide",
    languages: ["en"],
    eligibility: "Anyone; there is a small fee for the first consultation.",
    planDomains: ["legal", "debt"],
    helpNeeds: ["legal"],
  },
  {
    id: "ct-naacp-hartford",
    name: "Greater Hartford Branch NAACP",
    description: "Civil rights advocacy, discrimination complaints and ways to get involved in your community.",
    url: "https://greaterhartfordnaacp.org",
    hours: "By appointment",
    area: "Greater Hartford",
    languages: ["en"],
    eligibility: "Anyone.",
    planDomains: ["support"],
    helpNeeds: ["civic"],
  },
  {
    id: "hartford-311",
    name: "Hartford 311",
    description: "Report potholes, trash, streetlights, vacant or neglected buildings, housing code problems and other city issues.",
    phone: "311",
    url: "https://www.hartfordct.gov/Government/Departments/311-Customer-Service",
    hours: "Mon–Fri; online any time",
    area: "Hartford",
    languages: ["en", "es"],
    eligibility: "Hartford residents.",
    planDomains: ["housing"],
    helpNeeds: ["civic", "housing"],
  },
  {
    id: "ct-voter-lookup",
    name: "CT Secretary of the State: Voter Lookup",
    description: "Check or update your voter registration and find your polling place.",
    url: "https://portaldir.ct.gov/sots/LookUp.aspx",
    hours: "Online any time",
    area: "Statewide",
    languages: ["en"],
    eligibility: "Connecticut residents.",
    planDomains: [],
    helpNeeds: ["civic"],
  },
];
