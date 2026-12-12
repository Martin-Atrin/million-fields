import { v } from "convex/values";
import { internalAction, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";
import { city, tier, topic } from "./schema";
import { CITIES, TOPICS, searchPlans, type City, type Topic } from "./sources";

type ExaResult = {
  url: string;
  title?: string | null;
  publishedDate?: string | null;
  text?: string | null;
};

const LOOKBACK_DAYS = 3;
const RESULTS_PER_TIER = 6;

export function titleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .slice(0, 80);
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

async function exaSearch(query: string, includeDomains: string[]): Promise<ExaResult[]> {
  const key = process.env.EXA_API_KEY;
  if (!key) throw new Error("EXA_API_KEY is not set in the Convex env");
  const since = new Date(Date.now() - LOOKBACK_DAYS * 864e5).toISOString();
  const res = await fetch("https://api.exa.ai/search", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key },
    body: JSON.stringify({
      query,
      type: "auto",
      numResults: RESULTS_PER_TIER,
      includeDomains,
      startPublishedDate: since,
      contents: { text: { maxCharacters: 6000 } },
    }),
  });
  if (!res.ok) throw new Error(`Exa ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { results?: ExaResult[] };
  return data.results ?? [];
}

/** Search all 4 geo tiers for one city and topic, and store new stories. */
export const run = internalAction({
  args: { city, topic },
  handler: async (ctx, args): Promise<{ found: number; added: number }> => {
    let found = 0;
    let added = 0;
    for (const plan of searchPlans(args.city as City, args.topic as Topic)) {
      let results: ExaResult[] = [];
      try {
        results = await exaSearch(plan.query, plan.includeDomains);
      } catch (e) {
        console.error(`ingest ${args.city}/${args.topic}/${plan.tier}:`, e);
        continue;
      }
      found += results.length;
      const items = results
        .filter((r) => r.title && r.text && r.text.length > 400)
        .map((r) => ({
          url: r.url,
          title: r.title!.trim(),
          source: hostOf(r.url),
          publishedAt: r.publishedDate ? Date.parse(r.publishedDate) || Date.now() : Date.now(),
          text: r.text!.slice(0, 6000),
        }));
      added += await ctx.runMutation(internal.ingest.store, {
        city: args.city,
        topic: args.topic,
        tier: plan.tier,
        items,
      });
    }
    console.log(`ingest ${args.city}/${args.topic}: found ${found}, added ${added}`);
    return { found, added };
  },
});

export const store = internalMutation({
  args: {
    city,
    topic,
    tier,
    items: v.array(
      v.object({
        url: v.string(),
        title: v.string(),
        source: v.string(),
        publishedAt: v.number(),
        text: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    let added = 0;
    for (const item of args.items) {
      const byUrl = await ctx.db
        .query("stories")
        .withIndex("by_url", (q) => q.eq("city", args.city).eq("url", item.url))
        .first();
      if (byUrl) continue;
      const key = titleKey(item.title);
      const byTitle = await ctx.db
        .query("stories")
        .withIndex("by_title", (q) => q.eq("city", args.city).eq("titleKey", key))
        .first();
      if (byTitle) continue;
      await ctx.db.insert("stories", {
        ...item,
        titleKey: key,
        city: args.city,
        topic: args.topic,
        tier: args.tier,
        fetchedAt: Date.now(),
      });
      added++;
    }
    return added;
  },
});

/** Cron entry: every city x topic. */
export const runAll = internalAction({
  args: {},
  handler: async (ctx) => {
    for (const c of Object.keys(CITIES) as City[]) {
      for (const t of Object.keys(TOPICS) as Topic[]) {
        await ctx.runAction(internal.ingest.run, { city: c, topic: t });
      }
    }
  },
});
