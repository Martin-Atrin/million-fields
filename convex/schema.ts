import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const city = v.union(v.literal("chiang-mai"), v.literal("bangkok"));
export const language = v.union(v.literal("en"), v.literal("th"));
export const level = v.union(
  v.literal("beginner"),
  v.literal("intermediate"),
  v.literal("advanced"),
);
export const topic = v.union(
  v.literal("ai"),
  v.literal("agriculture"),
  v.literal("science"),
);
// Geo ladder: area (city) -> country -> region (SE Asia) -> world.
export const tier = v.union(
  v.literal("area"),
  v.literal("country"),
  v.literal("region"),
  v.literal("world"),
);

export default defineSchema({
  // Anonymous listener profile. deviceId is a random UUID kept in a
  // long-lived first-party cookie + localStorage. No accounts.
  profiles: defineTable({
    deviceId: v.string(),
    city,
    language,
    level,
    topics: v.array(topic),
    lastSeen: v.number(),
  }).index("by_device", ["deviceId"]),

  // One news event. For the demo one article = one story; duplicates are
  // dropped by URL and by normalized title.
  stories: defineTable({
    city,
    topic,
    tier,
    url: v.string(),
    titleKey: v.string(),
    title: v.string(),
    source: v.string(),
    publishedAt: v.number(),
    text: v.string(),
    fetchedAt: v.number(),
    // Exa enrichment: related coverage of the same event (other outlets).
    related: v.optional(
      v.array(v.object({ title: v.string(), source: v.string(), url: v.string(), text: v.string() })),
    ),
    enrichedAt: v.optional(v.number()),
  })
    .index("by_url", ["city", "url"])
    .index("by_title", ["city", "titleKey"])
    .index("by_feed", ["city", "topic", "tier", "publishedAt"]),

  // Script + audio of one story for one level and language.
  clips: defineTable({
    storyId: v.id("stories"),
    city,
    topic,
    tier,
    level,
    language,
    status: v.union(
      v.literal("queued"),
      v.literal("scripting"),
      v.literal("voicing"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    headline: v.optional(v.string()),
    script: v.optional(v.string()),
    audioId: v.optional(v.id("_storage")),
    durationSec: v.optional(v.number()),
    chars: v.optional(v.number()),
    error: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_story", ["storyId", "level", "language"])
    .index("by_channel", ["city", "language", "level", "status", "createdAt"]),

  // One podcast episode for a channel: 3-4 enriched stories, voiced as a
  // two-host conversation by ElevenLabs Studio (GenFM).
  episodes: defineTable({
    city,
    language,
    level,
    topics: v.array(topic),
    storyIds: v.array(v.id("stories")),
    headlines: v.array(v.object({ title: v.string(), source: v.string(), tier })),
    status: v.union(
      v.literal("enriching"),
      v.literal("producing"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    title: v.optional(v.string()),
    script: v.optional(v.string()),
    chars: v.optional(v.number()),
    projectId: v.optional(v.string()),
    audioId: v.optional(v.id("_storage")),
    durationSec: v.optional(v.number()),
    polls: v.optional(v.number()),
    error: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_channel", ["city", "language", "level", "status", "createdAt"]),

  // ElevenLabs character usage per month (YYYY-MM), for the budget guard.
  usage: defineTable({
    month: v.string(),
    ttsChars: v.number(),
  }).index("by_month", ["month"]),
});
