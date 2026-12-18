// Records the neighborhood stories (src/lib/neighborhood-stories.ts) in English
// and Spanish, once each, so listening to one costs nothing. Run it on your own
// computer after the words or the Census numbers change:
//
//   npx bun scripts/record-neighborhood-stories.ts           list what needs recording
//   npx bun scripts/record-neighborhood-stories.ts --record  record it
//
// Recording needs ELEVENLABS_API_KEY in .env.local and uses ElevenLabs credits,
// so read the stories first. Only new or changed stories are recorded, and old
// recordings are deleted. Commit the files in public/audio/neighborhoods.

import { existsSync, mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { HARTFORD_NEIGHBORHOOD_STATS } from "../src/data/hartford-neighborhood-data";
import { neighborhoodStory, storyAudioPath, type StoryLanguage } from "../src/lib/neighborhood-stories";
import { requestSpeech, spokenText } from "../src/lib/speech";

const AUDIO_DIR = new URL("../public/audio/neighborhoods/", import.meta.url);
const LANGUAGES: StoryLanguage[] = ["en", "es"];

const stories = HARTFORD_NEIGHBORHOOD_STATS.filter((s) => s.geographyType === "Neighborhood").flatMap(({ name }) =>
  LANGUAGES.map((language) => {
    const text = neighborhoodStory(name, language);
    if (!text) throw new Error(`There's no story for ${name}.`);
    const fileName = storyAudioPath(name, language, text).split("/").pop()!;
    return { name, language, text, fileName, file: new URL(fileName, AUDIO_DIR) };
  }),
);

const todo = stories.filter((s) => !existsSync(s.file));
const characters = todo.reduce((sum, s) => sum + spokenText(s.text, s.language).length, 0);
console.log(`${stories.length - todo.length} of ${stories.length} stories are recorded.`);
for (const s of todo) console.log(`  Needs recording: ${s.name} (${s.language})`);

if (todo.length > 0 && !process.argv.includes("--record")) {
  console.log(`Recording them sends about ${characters.toLocaleString("en-US")} characters to ElevenLabs. Add --record to do it.`);
  process.exitCode = 1;
} else if (todo.length > 0) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error("ELEVENLABS_API_KEY is missing. Add it to .env.local.");
  mkdirSync(AUDIO_DIR, { recursive: true });
  for (const s of todo) {
    const res = await requestSpeech(apiKey, s.text, s.language, "mp3_44100_64");
    if (!res.ok) throw new Error(`ElevenLabs error ${res.status}: ${(await res.text()).slice(0, 300)}`);
    writeFileSync(s.file, Buffer.from(await res.arrayBuffer()));
    console.log(`Recorded ${s.name} (${s.language})`);
  }
}

// Clear out old recordings only once every story has a new one.
if (stories.every((s) => existsSync(s.file))) {
  const keep = new Set(stories.map((s) => s.fileName));
  for (const file of readdirSync(AUDIO_DIR)) {
    if (file.endsWith(".mp3") && !keep.has(file)) unlinkSync(new URL(file, AUDIO_DIR));
  }
}
