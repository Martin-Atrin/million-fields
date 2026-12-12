import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { city, language, level, topic } from "./schema";
import { type Tier } from "./sources";
import { episodePrompt } from "./prompts";
import { elevenDialogue, type Turn } from "./produce";

// Pipeline: Exa finds the stories (ingest.ts) -> Exa enriches each story with
// related coverage -> Convex bundles 3 stories per channel into an episode ->
// Grok writes one two-host conversation -> ElevenLabs Text to Dialogue voices
// it -> Convex stores the MP3 and serves the playlist.

const STORIES_PER_EPISODE = 3;
const MAX_EPISODES_PER_CHANNEL_PER_DAY = 4;
const MAX_EPISODE_CHARS = 9000; // budget guard per episode (D-1)

const TIER_LABEL: Record<Tier, string> = {
  area: "local",
  country: "Thailand",
  region: "Southeast Asia",
  world: "world",
};

// ---------- Exa enrichment ----------

type ExaResult = { url: string; title?: string | null; text?: string | null };

async function exaRelated(url: string): Promise<{ title: string; source: string; url: string; text: string }[]> {
  const key = process.env.EXA_API_KEY;
  if (!key) throw new Error("EXA_API_KEY is not set in the Convex env");
  const res = await fetch("https://api.exa.ai/findSimilar", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key },
    body: JSON.stringify({
      url,
      numResults: 3,
      excludeSourceDomain: true,
      startPublishedDate: new Date(Date.now() - 14 * 864e5).toISOString(),
      contents: { text: { maxCharacters: 1500 } },
    }),
  });
  if (!res.ok) throw new Error(`Exa findSimilar ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { results?: ExaResult[] };
  return (data.results ?? [])
    .filter((r) => r.title && r.text && r.text.length > 200)
    .map((r) => ({
      title: r.title!.trim(),
      source: new URL(r.url).hostname.replace(/^www\./, ""),
      url: r.url,
      text: r.text!.slice(0, 1500),
    }));
}

export const saveRelated = internalMutation({
  args: {
    storyId: v.id("stories"),
    related: v.array(v.object({ title: v.string(), source: v.string(), url: v.string(), text: v.string() })),
  },
  handler: async (ctx, { storyId, related }) => {
    await ctx.db.patch(storyId, { related, enrichedAt: Date.now() });
  },
});

// ---------- Episodes ----------

const settings = { city, language, level, topics: v.array(topic) };

/** Ask for the next episode of a channel (shared by all its listeners). */
export const requestEpisode = internalMutation({
  args: settings,
  handler: async (ctx, args) => {
    const channel = await ctx.db
      .query("episodes")
      .withIndex("by_channel", (q) => q.eq("city", args.city).eq("language", args.language).eq("level", args.level))
      .collect();
    if (channel.some((e) => e.status === "enriching" || e.status === "producing")) return { queued: false };
    if (channel.filter((e) => e.createdAt > Date.now() - 864e5).length >= MAX_EPISODES_PER_CHANNEL_PER_DAY)
      return { queued: false };

    const used = new Set(channel.filter((e) => e.status !== "failed").flatMap((e) => e.storyIds));
    // Geo ladder: local first, then Thailand, region, world; rotate topics.
    const picked: Doc<"stories">[] = [];
    for (const tier of ["area", "country", "region", "world"] as const) {
      for (const t of args.topics) {
        if (picked.length >= STORIES_PER_EPISODE) break;
        const rows = await ctx.db
          .query("stories")
          .withIndex("by_feed", (q) => q.eq("city", args.city).eq("topic", t).eq("tier", tier))
          .order("desc")
          .take(8);
        const next = rows.find((s) => !used.has(s._id) && !picked.some((p) => p._id === s._id));
        if (next) picked.push(next);
      }
    }
    if (!picked.length) return { queued: false };
    const episodeId = await ctx.db.insert("episodes", {
      ...args,
      storyIds: picked.map((s) => s._id),
      headlines: picked.map((s) => ({ title: s.title, source: s.source, tier: s.tier })),
      status: "enriching",
      createdAt: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.podcast.produce, { episodeId });
    return { queued: true };
  },
});

export const loadEpisode = internalQuery({
  args: { episodeId: v.id("episodes") },
  handler: async (ctx, { episodeId }) => {
    const episode = await ctx.db.get(episodeId);
    if (!episode) return null;
    const stories = (await Promise.all(episode.storyIds.map((id) => ctx.db.get(id)))).filter(
      (s): s is Doc<"stories"> => s !== null,
    );
    return { episode, stories };
  },
});

export const patchEpisode = internalMutation({
  args: {
    episodeId: v.id("episodes"),
    fields: v.object({
      status: v.optional(
        v.union(v.literal("enriching"), v.literal("producing"), v.literal("ready"), v.literal("failed")),
      ),
      projectId: v.optional(v.string()),
      audioId: v.optional(v.id("_storage")),
      durationSec: v.optional(v.number()),
      polls: v.optional(v.number()),
      error: v.optional(v.string()),
    }),
  },
  handler: async (ctx, { episodeId, fields }) => {
    await ctx.db.patch(episodeId, fields);
  },
});

function storySource(s: Doc<"stories">, i: number): string {
  const date = new Date(s.publishedAt).toISOString().slice(0, 10);
  const related = (s.related ?? [])
    .map((r) => `- ${r.title} (${r.source}): ${r.text.slice(0, 900)}`)
    .join("\n");
  return `STORY ${i + 1} (${TIER_LABEL[s.tier]} news, ${s.topic}, ${date}, ${s.source})
HEADLINE: ${s.title}
FACTS:
${s.text.slice(0, 3500)}
${related ? `\nOTHER OUTLETS ON THE SAME EVENT (extra context):\n${related}` : ""}`;
}

/** Enrich with Exa, then start the ElevenLabs podcast. */
export const produce = internalAction({
  args: { episodeId: v.id("episodes") },
  handler: async (ctx, { episodeId }) => {
    const loaded = await ctx.runQuery(internal.podcast.loadEpisode, { episodeId });
    if (!loaded) return;
    const { episode, stories } = loaded;
    try {
      for (const s of stories) {
        if (s.enrichedAt) continue;
        try {
          const related = await exaRelated(s.url);
          await ctx.runMutation(internal.podcast.saveRelated, { storyId: s._id, related });
          s.related = related;
        } catch (e) {
          console.warn("enrich", s._id, e); // a story without context still works
        }
      }
      // Grok writes one two-host conversation over the enriched stories.
      await ctx.runMutation(internal.podcast.patchEpisode, { episodeId, fields: { status: "producing" } });
      const { system, user } = episodePrompt({
        city: episode.city,
        level: episode.level,
        language: episode.language,
        stories: stories.map(storySource),
      });
      const draft = await grokDialogue(system, user);
      const title = draft.title;
      const turns = episode.language === "th" ? fixThaiParticles(draft.turns) : draft.turns;
      const chars = turns.reduce((n, t) => n + t.text.length, 0);
      const ok = await ctx.runMutation(internal.produce.reserveChars, { chars });
      if (!ok) throw new Error("Monthly ElevenLabs character budget reached");
      await ctx.runMutation(internal.podcast.saveScript, { episodeId, title, script: JSON.stringify(turns), chars });

      // ElevenLabs Text to Dialogue voices it (Studio podcast API needs an allow-listed account).
      const audio = await elevenDialogue(turns, episode.language);
      const audioId: Id<"_storage"> = await ctx.storage.store(new Blob([audio], { type: "audio/mpeg" }));
      const durationSec = Math.round((audio.byteLength * 8) / 64000); // 64 kbps
      await ctx.runMutation(internal.podcast.patchEpisode, {
        episodeId,
        fields: { status: "ready", audioId, durationSec },
      });
    } catch (e) {
      console.error("produce", episodeId, e);
      await ctx.runMutation(internal.podcast.patchEpisode, {
        episodeId,
        fields: { status: "failed", error: String(e).slice(0, 500) },
      });
    }
  },
});

export const saveScript = internalMutation({
  args: { episodeId: v.id("episodes"), title: v.string(), script: v.string(), chars: v.number() },
  handler: async (ctx, { episodeId, ...fields }) => {
    await ctx.db.patch(episodeId, fields);
  },
});

async function grokDialogue(system: string, user: string): Promise<{ title: string; turns: Turn[] }> {
  const key = process.env.XAI_API_KEY;
  if (!key) throw new Error("XAI_API_KEY is not set in the Convex env");
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.XAI_MODEL ?? "grok-4.7",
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
  const turns: Turn[] = [];
  let total = 0;
  for (const t of json.turns ?? []) {
    const text = (t.text ?? "").trim();
    if (!text) continue;
    if (total + text.length > MAX_EPISODE_CHARS) break;
    turns.push({ speaker: t.speaker === "B" ? "B" : "A", text });
    total += text.length;
  }
  if (turns.length < 4) throw new Error("Grok returned too few turns");
  return { title: (json.headline ?? "").trim(), turns };
}

// Demo channels kept warm so Play starts at once (budget D-1: ~7k chars each).
const WARM_CHANNELS = [
  { city: "chiang-mai", language: "en", level: "beginner" },
  { city: "chiang-mai", language: "en", level: "advanced" },
  { city: "chiang-mai", language: "th", level: "beginner" },
  { city: "bangkok", language: "en", level: "beginner" },
] as const;

/** Make sure each demo channel has at least `min` ready or pending episodes. */
export const warm = internalMutation({
  args: { min: v.optional(v.number()) },
  handler: async (ctx, { min = 1 }) => {
    let queued = 0;
    for (const ch of WARM_CHANNELS) {
      const rows = await ctx.db
        .query("episodes")
        .withIndex("by_channel", (q) => q.eq("city", ch.city).eq("language", ch.language).eq("level", ch.level))
        .collect();
      const live = rows.filter((e) => e.status !== "failed");
      if (live.length >= min || live.some((e) => e.status === "enriching" || e.status === "producing")) continue;
      const used = new Set(live.flatMap((e) => e.storyIds));
      const picked: Doc<"stories">[] = [];
      for (const tier of ["area", "country", "region", "world"] as const) {
        for (const t of ["ai", "agriculture", "science"] as const) {
          if (picked.length >= STORIES_PER_EPISODE) break;
          const s = (
            await ctx.db
              .query("stories")
              .withIndex("by_feed", (q) => q.eq("city", ch.city).eq("topic", t).eq("tier", tier))
              .order("desc")
              .take(8)
          ).find((x) => !used.has(x._id) && !picked.some((p) => p._id === x._id));
          if (s) picked.push(s);
        }
      }
      if (!picked.length) continue;
      const episodeId = await ctx.db.insert("episodes", {
        ...ch,
        topics: ["ai", "agriculture", "science"],
        storyIds: picked.map((s) => s._id),
        headlines: picked.map((s) => ({ title: s.title, source: s.source, tier: s.tier })),
        status: "enriching",
        createdAt: Date.now(),
      });
      await ctx.scheduler.runAfter(queued * 5000, internal.podcast.produce, { episodeId });
      queued++;
    }
    return { queued };
  },
});

/**
 * Fill stations for the demo: for each channel, queue episodes until it has
 * `episodes` non-failed episodes. Staggered so xAI and ElevenLabs are not hit
 * all at once.
 */
export const fill = internalMutation({
  args: {
    plan: v.array(
      v.object({ city, language, level, episodes: v.number(), stories: v.optional(v.number()), topic: v.optional(topic) }),
    ),
    staggerMs: v.optional(v.number()),
    // Remake mode: count (and avoid stories of) only episodes made at or after
    // `since`, so new episodes can replace old ones on the same stories.
    since: v.optional(v.number()),
  },
  handler: async (ctx, { plan, staggerMs = 30_000, since = 0 }) => {
    let queued = 0;
    for (const ch of plan) {
      const rows = await ctx.db
        .query("episodes")
        .withIndex("by_channel", (q) => q.eq("city", ch.city).eq("language", ch.language).eq("level", ch.level))
        .collect();
      // Segment mode (ch.topic): count only single-topic segments of that topic.
      const live = rows.filter(
        (e) =>
          e.status !== "failed" &&
          e.createdAt >= since &&
          (!ch.topic || (e.topics.length === 1 && e.topics[0] === ch.topic)),
      );
      const used = new Set(rows.filter((e) => e.status !== "failed").flatMap((e) => e.storyIds));
      for (let n = live.length; n < ch.episodes; n++) {
        const want = ch.stories ?? STORIES_PER_EPISODE;
        const picked: Doc<"stories">[] = [];
        for (const tier of ["area", "country", "region", "world"] as const) {
          for (const t of ch.topic ? [ch.topic] : (["ai", "agriculture", "science"] as const)) {
            if (picked.length >= want) break;
            const s = (
              await ctx.db
                .query("stories")
                .withIndex("by_feed", (q) => q.eq("city", ch.city).eq("topic", t).eq("tier", tier))
                .order("desc")
                .take(10)
            ).find((x) => !used.has(x._id) && !picked.some((p) => p._id === x._id));
            if (s) picked.push(s);
          }
        }
        if (!picked.length && ch.topic) {
          // Few stories for this topic: reuse the newest one rather than skip.
          const any = await ctx.db
            .query("stories")
            .withIndex("by_feed", (q) => q.eq("city", ch.city).eq("topic", ch.topic!))
            .order("desc")
            .first();
          if (any) picked.push(any);
        }
        if (!picked.length) break;
        picked.forEach((p) => used.add(p._id));
        const episodeId = await ctx.db.insert("episodes", {
          city: ch.city,
          language: ch.language,
          level: ch.level,
          topics: [...new Set(picked.map((s) => s.topic))],
          storyIds: picked.map((s) => s._id),
          headlines: picked.map((s) => ({ title: s.title, source: s.source, tier: s.tier })),
          status: "enriching",
          createdAt: Date.now(),
        });
        await ctx.scheduler.runAfter(queued * staggerMs, internal.podcast.produce, { episodeId });
        queued++;
      }
    }
    return { queued };
  },
});

/** Take episodes of a channel made before `before` off the air (status failed). */
export const retire = internalMutation({
  args: { city, language, before: v.number() },
  handler: async (ctx, { city, language, before }) => {
    const rows = await ctx.db.query("episodes").collect();
    let n = 0;
    for (const e of rows) {
      if (e.city !== city || e.language !== language || e.createdAt >= before || e.status === "failed") continue;
      await ctx.db.patch(e._id, { status: "failed", error: "retired (remade)" });
      n++;
    }
    return { retired: n };
  },
});

/**
 * Thai polite particles must match the speaker's gender: host A (Jess) is a
 * woman (ค่ะ / คะ), host B (Chris) is a man (ครับ). Grok mixes them up now and
 * then, and Thai listeners hear it at once, so fix it deterministically.
 */
export function fixThaiParticles(turns: Turn[]): Turn[] {
  return turns.map((t) => {
    let text = t.text;
    if (t.speaker === "B") {
      text = text.replace(/ค่ะ|คะ(?![\u0E00-\u0E7F])/g, "ครับ");
    } else {
      // Female: คะ in questions, ค่ะ otherwise.
      text = text.replace(/ครับ(\s*[?？])/g, "คะ$1").replace(/ครับ/g, "ค่ะ");
    }
    return { ...t, text };
  });
}
