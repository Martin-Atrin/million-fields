import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { city, language, level, topic } from "./schema";
import type { Tier } from "./sources";

const settings = {
  city,
  language,
  level,
  topics: v.array(topic),
};

// Order of the geo ladder in a playlist (area/country weigh 3, region/world 2).
const LADDER: Tier[] = ["area", "country", "world", "region", "area", "country", "area", "country", "world", "region"];

function ladderOrder<T extends { tier: Tier }>(items: T[]): T[] {
  const byTier = new Map<Tier, T[]>();
  for (const it of items) byTier.set(it.tier, [...(byTier.get(it.tier) ?? []), it]);
  const out: T[] = [];
  let i = 0;
  while (out.length < items.length && i < items.length * LADDER.length) {
    const next = byTier.get(LADDER[i % LADDER.length])?.shift();
    if (next) out.push(next);
    i++;
  }
  return out;
}

export const getProfile = query({
  args: { deviceId: v.string() },
  handler: async (ctx, { deviceId }) => {
    return await ctx.db
      .query("profiles")
      .withIndex("by_device", (q) => q.eq("deviceId", deviceId))
      .first();
  },
});

export const saveProfile = mutation({
  args: { deviceId: v.string(), ...settings },
  handler: async (ctx, args) => {
    if (args.deviceId.length < 16 || args.deviceId.length > 64) throw new Error("bad deviceId");
    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_device", (q) => q.eq("deviceId", args.deviceId))
      .first();
    const row = { ...args, topics: [...new Set(args.topics)], lastSeen: Date.now() };
    if (existing) await ctx.db.patch(existing._id, row);
    else await ctx.db.insert("profiles", row);
  },
});

/** The listener's playlist: ready clips for their channel, in geo-ladder order. */
export const playlist = query({
  args: settings,
  handler: async (ctx, args) => {
    const clips = await ctx.db
      .query("clips")
      .withIndex("by_channel", (q) =>
        q.eq("city", args.city).eq("language", args.language).eq("level", args.level).eq("status", "ready"),
      )
      .order("desc")
      .take(60);
    const mine = clips.filter((c) => args.topics.includes(c.topic));
    const ordered = ladderOrder(mine);
    const items = await Promise.all(
      ordered.map(async (c) => {
        const story = await ctx.db.get(c.storyId);
        return {
          id: c._id,
          headline: c.headline ?? story?.title ?? "",
          topic: c.topic,
          tier: c.tier,
          source: story?.source ?? "",
          url: c.audioId ? await ctx.storage.getUrl(c.audioId) : null,
          durationSec: c.durationSec ?? 0,
        };
      }),
    );
    const pending = await ctx.db
      .query("clips")
      .withIndex("by_channel", (q) =>
        q.eq("city", args.city).eq("language", args.language).eq("level", args.level),
      )
      .filter((q) =>
        q.or(
          q.eq(q.field("status"), "queued"),
          q.eq(q.field("status"), "scripting"),
          q.eq(q.field("status"), "voicing"),
        ),
      )
      .collect();
    return { items: items.filter((i) => i.url), pending: pending.length };
  },
});

const MAX_PENDING_PER_CHANNEL = 2;
const MAX_NEW_CLIPS_PER_CHANNEL_PER_DAY = 6;

/**
 * Ask for more audio for a channel. Clips are made on demand and shared by
 * every listener with the same city, language and level (D-1 budget).
 */
export const request = internalMutation({
  args: settings,
  handler: async (ctx, args) => {
    const channel = await ctx.db
      .query("clips")
      .withIndex("by_channel", (q) =>
        q.eq("city", args.city).eq("language", args.language).eq("level", args.level),
      )
      .collect();
    const pending = channel.filter((c) => ["queued", "scripting", "voicing"].includes(c.status));
    const today = channel.filter((c) => c.createdAt > Date.now() - 864e5);
    const room = Math.min(
      MAX_PENDING_PER_CHANNEL - pending.length,
      MAX_NEW_CLIPS_PER_CHANNEL_PER_DAY - today.length,
    );
    if (room <= 0) return { queued: 0 };

    // Newest stories per tier for the listener's topics, without a clip yet.
    const candidates: Doc<"stories">[] = [];
    for (const t of args.topics) {
      for (const tier of ["area", "country", "region", "world"] as const) {
        const rows = await ctx.db
          .query("stories")
          .withIndex("by_feed", (q) => q.eq("city", args.city).eq("topic", t).eq("tier", tier))
          .order("desc")
          .take(5);
        candidates.push(...rows);
      }
    }
    const done = new Set(channel.map((c) => c.storyId));
    const fresh = ladderOrder(candidates.filter((s) => !done.has(s._id)));
    let queued = 0;
    for (const story of fresh.slice(0, room)) {
      const clipId = await ctx.db.insert("clips", {
        storyId: story._id,
        city: story.city,
        topic: story.topic,
        tier: story.tier,
        level: args.level,
        language: args.language,
        status: "queued",
        createdAt: Date.now(),
      });
      await ctx.scheduler.runAfter(0, internal.produce.generate, { clipId });
      queued++;
    }
    return { queued };
  },
});

/** For the ticker when nothing is ready yet: newest story titles. */
export const headlines = query({
  args: { city, topics: v.array(topic) },
  handler: async (ctx, args) => {
    const out: { title: string; source: string; tier: Tier }[] = [];
    for (const t of args.topics) {
      const rows = await ctx.db
        .query("stories")
        .withIndex("by_feed", (q) => q.eq("city", args.city).eq("topic", t))
        .order("desc")
        .take(4);
      out.push(...rows.map((r) => ({ title: r.title, source: r.source, tier: r.tier })));
    }
    return out.slice(0, 12);
  },
});

/** The listener's playlist: ready podcast episodes of their channel, newest first. */
export const episodes = query({
  args: settings,
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("episodes")
      .withIndex("by_channel", (q) =>
        q.eq("city", args.city).eq("language", args.language).eq("level", args.level).eq("status", "ready"),
      )
      .order("desc")
      .take(20);
    const mine = rows.filter((e) => e.topics.some((t) => args.topics.includes(t)));
    const items = await Promise.all(
      mine.map(async (e) => ({
        id: e._id,
        headline: e.title ?? e.headlines[0]?.title ?? "",
        stories: e.headlines,
        tier: e.headlines[0]?.tier ?? ("area" as const),
        source: e.headlines.map((h) => h.source).join(", "),
        url: e.audioId ? await ctx.storage.getUrl(e.audioId) : null,
        durationSec: e.durationSec ?? 0,
      })),
    );
    const pending = await ctx.db
      .query("episodes")
      .withIndex("by_channel", (q) =>
        q.eq("city", args.city).eq("language", args.language).eq("level", args.level),
      )
      .filter((q) => q.or(q.eq(q.field("status"), "enriching"), q.eq(q.field("status"), "producing")))
      .collect();
    return { items: items.filter((i) => i.url), pending: pending.length };
  },
});

// ---------- Web radio: Convex routes listeners to a station schedule ----------
// Audio files live in Convex storage. A station = one channel (city x language
// x level). Its schedule is the loop of its ready episodes on a shared clock,
// so all listeners of a station hear the same thing at the same moment. The
// client only plays the routed file at the routed offset.

const STATION_EPOCH = Date.UTC(2026, 11, 12); // shared clock origin

type Channel = { city: "chiang-mai" | "bangkok"; language: "en" | "th"; level: "beginner" | "intermediate" | "advanced" };

function fallbacks(c: Channel): Channel[] {
  const otherCity = c.city === "chiang-mai" ? "bangkok" : "chiang-mai";
  const levels = ["beginner", "intermediate", "advanced"] as const;
  const out: Channel[] = [c];
  for (const l of levels) if (l !== c.level) out.push({ ...c, level: l });
  out.push({ ...c, city: otherCity });
  for (const l of levels) if (l !== c.level) out.push({ ...c, city: otherCity, level: l });
  return out;
}

export const station = query({
  args: settings,
  handler: async (ctx, args) => {
    // Topic routing (D-8): pass 1 plays only audio whose topics are all chosen
    // (single-topic segments, or mixed episodes when all their topics are
    // chosen); pass 2 accepts any overlap; pass 3 anything, so Play never
    // meets silence.
    const passes = [
      (e: Doc<"episodes">) => e.topics.every((t) => args.topics.includes(t)),
      (e: Doc<"episodes">) => e.topics.some((t) => args.topics.includes(t)),
      () => true,
    ];
    for (const [pass, ok] of passes.entries())
    for (const ch of fallbacks(args)) {
      const rows = await ctx.db
        .query("episodes")
        .withIndex("by_channel", (q) =>
          q.eq("city", ch.city).eq("language", ch.language).eq("level", ch.level).eq("status", "ready"),
        )
        .order("asc")
        .take(48);
      const list = rows.filter(ok);
      if (!list.length) continue;
      const items = await Promise.all(
        list.map(async (e) => ({
          id: e._id,
          headline: e.title ?? e.headlines[0]?.title ?? "",
          stories: e.headlines,
          tier: e.headlines[0]?.tier ?? ("area" as const),
          source: e.headlines.map((h) => h.source).join(", "),
          url: e.audioId ? await ctx.storage.getUrl(e.audioId) : null,
          durationSec: e.durationSec ?? 0,
        })),
      );
      return {
        epoch: STATION_EPOCH,
        routed: ch, // the station actually playing (may differ from the request)
        exact: pass === 0 && ch.city === args.city && ch.level === args.level,
        items: items.filter((i) => i.url && i.durationSec > 0),
        pending: 0,
      };
    }
    return { epoch: STATION_EPOCH, routed: null, exact: false, items: [], pending: 0 };
  },
});
