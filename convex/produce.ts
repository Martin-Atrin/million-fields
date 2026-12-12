import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { scriptPrompt } from "./prompts";

// ElevenLabs Creator plan: 131,000 chars a month (D-1). Keep a margin.
const DEFAULT_MONTHLY_BUDGET = 120_000;
const MAX_SCRIPT_CHARS = 4500;

function month(): string {
  return new Date().toISOString().slice(0, 7);
}

export const load = internalQuery({
  args: { clipId: v.id("clips") },
  handler: async (ctx, { clipId }) => {
    const clip = await ctx.db.get(clipId);
    if (!clip) return null;
    const story = await ctx.db.get(clip.storyId);
    if (!story) return null;
    return { clip, story };
  },
});

export const patch = internalMutation({
  args: {
    clipId: v.id("clips"),
    fields: v.object({
      status: v.optional(
        v.union(
          v.literal("queued"),
          v.literal("scripting"),
          v.literal("voicing"),
          v.literal("ready"),
          v.literal("failed"),
        ),
      ),
      headline: v.optional(v.string()),
      script: v.optional(v.string()),
      audioId: v.optional(v.id("_storage")),
      durationSec: v.optional(v.number()),
      chars: v.optional(v.number()),
      error: v.optional(v.string()),
    }),
  },
  handler: async (ctx, { clipId, fields }) => {
    await ctx.db.patch(clipId, fields);
  },
});

/** Reserve TTS characters against the monthly budget. Returns false if over. */
export const reserveChars = internalMutation({
  args: { chars: v.number() },
  handler: async (ctx, { chars }) => {
    const budget = Number(process.env.TTS_MONTHLY_CHAR_BUDGET ?? DEFAULT_MONTHLY_BUDGET);
    const m = month();
    const row = await ctx.db
      .query("usage")
      .withIndex("by_month", (q) => q.eq("month", m))
      .first();
    const used = row?.ttsChars ?? 0;
    if (used + chars > budget) return false;
    if (row) await ctx.db.patch(row._id, { ttsChars: used + chars });
    else await ctx.db.insert("usage", { month: m, ttsChars: chars });
    return true;
  },
});

export type Turn = { speaker: "A" | "B"; text: string };

// Two hosts (D-6): A = Jessica (host), B = Chris (co-host). Same voices for Thai.
const VOICE_A = "cgSgspJ2msm6clMCkdW9";
const VOICE_B = "iP95p4xoKVk53GoZ742B";
// Keep each Text to Dialogue request small; split at turn boundaries.
const MAX_REQUEST_CHARS = 1800;

function scriptChars(turns: Turn[]): number {
  return turns.reduce((n, t) => n + t.text.length, 0);
}

export function parseTurns(script: string): Turn[] {
  const turns = JSON.parse(script) as Turn[];
  if (!Array.isArray(turns) || turns.length === 0) throw new Error("Empty script");
  return turns;
}

async function grokScript(
  story: Doc<"stories">,
  clip: Doc<"clips">,
): Promise<{ headline: string; turns: Turn[] }> {
  const key = process.env.XAI_API_KEY;
  if (!key) throw new Error("XAI_API_KEY is not set in the Convex env");
  const model = process.env.XAI_MODEL ?? "grok-4";
  const { system, user } = scriptPrompt({
    city: story.city,
    topic: story.topic,
    tier: story.tier,
    level: clip.level,
    language: clip.language,
    title: story.title,
    source: story.source,
    publishedAt: story.publishedAt,
    text: story.text,
  });
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
      temperature: 0.8,
    }),
  });
  if (!res.ok) throw new Error(`xAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  const raw = data.choices[0]?.message?.content ?? "";
  const json = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)) as {
    headline?: string;
    turns?: { speaker?: string; text?: string }[];
  };
  if (!json.headline || !Array.isArray(json.turns)) throw new Error("Grok returned no dialogue");
  const turns: Turn[] = [];
  let total = 0;
  for (const t of json.turns) {
    const text = (t.text ?? "").trim();
    if (!text) continue;
    if (total + text.length > MAX_SCRIPT_CHARS) break;
    turns.push({ speaker: t.speaker === "B" ? "B" : "A", text });
    total += text.length;
  }
  if (turns.length < 2) throw new Error("Grok returned too few turns");
  return { headline: json.headline.trim(), turns };
}

/** Group turns into requests of at most MAX_REQUEST_CHARS. */
function chunkTurns(turns: Turn[]): Turn[][] {
  const out: Turn[][] = [];
  let cur: Turn[] = [];
  let n = 0;
  for (const t of turns) {
    if (cur.length && n + t.text.length > MAX_REQUEST_CHARS) {
      out.push(cur);
      cur = [];
      n = 0;
    }
    cur.push(t);
    n += t.text.length;
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Remove a leading ID3v2 tag so MP3 parts can be joined. */
function stripId3(buf: Uint8Array): Uint8Array {
  if (buf.length > 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    const size = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
    return buf.subarray(10 + size + (buf[5] & 0x10 ? 10 : 0));
  }
  return buf;
}

export async function elevenDialogue(turns: Turn[], language: "en" | "th"): Promise<Uint8Array<ArrayBuffer>> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("ELEVENLABS_API_KEY is not set in the Convex env");
  const voiceA = process.env.ELEVENLABS_VOICE_A ?? VOICE_A;
  const voiceB = process.env.ELEVENLABS_VOICE_B ?? VOICE_B;
  const model = process.env.ELEVENLABS_DIALOGUE_MODEL ?? "eleven_v4";
  const parts: Uint8Array[] = [];
  for (const chunk of chunkTurns(turns)) {
    let res = await fetch(
      "https://api.elevenlabs.io/v1/text-to-dialogue?output_format=mp3_44100_64",
      {
        method: "POST",
        headers: { "content-type": "application/json", "xi-api-key": key },
        body: JSON.stringify({
          inputs: chunk.map((t) => ({ text: t.text, voice_id: t.speaker === "B" ? voiceB : voiceA })),
          model_id: model,
          language_code: language,
        }),
      },
    );
    for (let attempt = 1; attempt <= 4 && (res.status === 429 || res.status >= 500); attempt++) {
      await new Promise((r) => setTimeout(r, attempt * 8000));
      res = await fetch(
      "https://api.elevenlabs.io/v1/text-to-dialogue?output_format=mp3_44100_64",
      {
        method: "POST",
        headers: { "content-type": "application/json", "xi-api-key": key },
        body: JSON.stringify({
          inputs: chunk.map((t) => ({ text: t.text, voice_id: t.speaker === "B" ? voiceB : voiceA })),
          model_id: model,
          language_code: language,
        }),
      },
    );
    }
    if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    parts.push(parts.length === 0 ? buf : stripId3(buf));
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

async function elevenTts(text: string, language: "en" | "th"): Promise<ArrayBuffer> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("ELEVENLABS_API_KEY is not set in the Convex env");
  const voice =
    (language === "th" ? process.env.ELEVENLABS_VOICE_TH : process.env.ELEVENLABS_VOICE_EN) ??
    process.env.ELEVENLABS_VOICE ??
    "JBFqnCBsd6RMkjVDRZzb";
  const model = process.env.ELEVENLABS_MODEL ?? "eleven_v3";
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "xi-api-key": key },
      body: JSON.stringify({ text, model_id: model, language_code: language }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return await res.arrayBuffer();
}

/** Script with Grok, then voice with ElevenLabs, for one queued clip. */
export const generate = internalAction({
  args: { clipId: v.id("clips") },
  handler: async (ctx, { clipId }) => {
    const loaded = await ctx.runQuery(internal.produce.load, { clipId });
    if (!loaded) return;
    const { clip, story } = loaded;
    const fail = (e: unknown) =>
      ctx.runMutation(internal.produce.patch, {
        clipId,
        fields: { status: "failed", error: String(e).slice(0, 500) },
      });
    try {
      let headline = clip.headline;
      let turns: Turn[] | null = null;
      if (clip.script && headline) {
        try {
          turns = parseTurns(clip.script);
        } catch {
          turns = null; // old mono script: write a new dialogue
        }
      }
      if (!turns || !headline) {
        await ctx.runMutation(internal.produce.patch, { clipId, fields: { status: "scripting" } });
        ({ headline, turns } = await grokScript(story, clip));
        await ctx.runMutation(internal.produce.patch, {
          clipId,
          fields: { headline, script: JSON.stringify(turns), chars: scriptChars(turns) },
        });
      }
      const chars = scriptChars(turns);
      const ok = await ctx.runMutation(internal.produce.reserveChars, { chars });
      if (!ok) throw new Error("Monthly ElevenLabs character budget reached");
      await ctx.runMutation(internal.produce.patch, { clipId, fields: { status: "voicing" } });
      const audio = await elevenDialogue(turns, clip.language);
      const audioId: Id<"_storage"> = await ctx.storage.store(
        new Blob([audio], { type: "audio/mpeg" }),
      );
      // 64 kbps MP3: seconds = bytes * 8 / 64000.
      const durationSec = Math.round((audio.byteLength * 8) / 64000);
      await ctx.runMutation(internal.produce.patch, {
        clipId,
        fields: { status: "ready", audioId, durationSec },
      });
    } catch (e) {
      console.error("generate", clipId, e);
      await fail(e);
    }
  },
});

/** Smoke test for the voice: a very short sentence, returns the audio URL. */
export const ttsSmoke = internalAction({
  args: { text: v.string(), language: v.union(v.literal("en"), v.literal("th")) },
  handler: async (ctx, { text, language }) => {
    const ok = await ctx.runMutation(internal.produce.reserveChars, { chars: text.length });
    if (!ok) throw new Error("budget");
    const audio = await elevenTts(text, language);
    const id = await ctx.storage.store(new Blob([audio], { type: "audio/mpeg" }));
    return { bytes: audio.byteLength, seconds: Math.round((audio.byteLength * 8) / 64000), url: await ctx.storage.getUrl(id) };
  },
});

/** List the xAI models this key can use (to pick XAI_MODEL). */
export const xaiModels = internalAction({
  args: {},
  handler: async () => {
    const res = await fetch("https://api.x.ai/v1/language-models", {
      headers: { authorization: `Bearer ${process.env.XAI_API_KEY}` },
    });
    if (!res.ok) throw new Error(`xAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = (await res.json()) as { models: { id: string; aliases?: string[]; created?: number; input_modalities?: string[] }[] };
    return data.models
      .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
      .map((m) => `${m.id}  ${new Date((m.created ?? 0) * 1000).toISOString().slice(0, 10)}  ${(m.aliases ?? []).join(",")}`);
  },
});
