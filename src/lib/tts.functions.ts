import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requestSpeech } from "@/lib/speech";

// Stories run about 1,000-1,700 characters; the cap leaves room without letting
// anyone turn long text of their own into paid audio. The voice is fixed.
const InputSchema = z.object({
  text: z.string().min(1).max(4000),
  language: z.enum(["en", "es"]).optional().default("en"),
});

export const synthesizeStory = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => InputSchema.parse(data))
  .handler(async ({ data }): Promise<{ audioBase64: string; mimeType: string } | { error: string }> => {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      return { error: "Text-to-speech is not configured." };
    }
    const { claimUse } = await import("@/lib/usage-limits.server");
    const limitError = await claimUse("audio");
    if (limitError) return { error: limitError };

    const upstream = await requestSpeech(apiKey, data.text, data.language);

    if (!upstream.ok) {
      const errText = await upstream.text().catch(() => "");
      console.error("ElevenLabs TTS error", upstream.status, errText);
      return { error: `TTS failed (${upstream.status}).` };
    }

    const buf = await upstream.arrayBuffer();
    const audioBase64 = Buffer.from(buf).toString("base64");
    return { audioBase64, mimeType: "audio/mpeg" };
  });
