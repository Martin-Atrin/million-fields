// Vetted news sources and search plans. Edit this file to change what the
// radio listens to. Exa only searches these domains.

export type City = "chiang-mai" | "bangkok";
export type Language = "en" | "th";
export type Level = "beginner" | "intermediate" | "advanced";
export type Topic = "ai" | "agriculture" | "science";
export type Tier = "area" | "country" | "region" | "world";

export const CITIES: Record<City, { en: string; th: string; province: string }> = {
  "chiang-mai": { en: "Chiang Mai", th: "เชียงใหม่", province: "Chiang Mai province" },
  bangkok: { en: "Bangkok", th: "กรุงเทพมหานคร", province: "Bangkok" },
};

export const TOPICS: Record<Topic, { en: string; th: string; query: string }> = {
  ai: {
    en: "AI",
    th: "ปัญญาประดิษฐ์",
    query: "artificial intelligence, AI models, machine learning, AI in business",
  },
  agriculture: {
    en: "Agriculture",
    th: "เกษตรกรรม",
    query: "agriculture, farming, crops, rice, durian, longan, agritech, food prices",
  },
  science: {
    en: "Science",
    th: "วิทยาศาสตร์",
    query: "science research, discovery, study, climate science, health research",
  },
};

export const TIERS: Tier[] = ["area", "country", "region", "world"];

// Thai national and local outlets (English and Thai language).
const THAILAND = [
  "bangkokpost.com",
  "nationthailand.com",
  "thaipbsworld.com",
  "khaosodenglish.com",
  "thethaiger.com",
  "thaipbs.or.th",
  "thairath.co.th",
  "matichon.co.th",
  "prachachat.net",
  "bangkokbiznews.com",
  "khaosod.co.th",
];
const CHIANG_MAI_LOCAL = ["chiangmaicitylife.com", "chiangmainews.co.th"];
const REGION = [
  "asia.nikkei.com",
  "channelnewsasia.com",
  "scmp.com",
  "thediplomat.com",
  "eco-business.com",
  "mongabay.com",
  "reuters.com",
];
const WORLD_GENERAL = ["reuters.com", "apnews.com", "bbc.com", "theguardian.com"];
const WORLD_TOPIC: Record<Topic, string[]> = {
  ai: [
    "technologyreview.com",
    "arstechnica.com",
    "theverge.com",
    "wired.com",
    "venturebeat.com",
    "huggingface.co",
    "deepmind.google",
    "anthropic.com",
    "openai.com",
    "x.ai",
  ],
  agriculture: [
    "fao.org",
    "cgiar.org",
    "irri.org",
    "agfundernews.com",
    "modernfarmer.com",
    "worldbank.org",
  ],
  science: [
    "nature.com",
    "science.org",
    "newscientist.com",
    "quantamagazine.org",
    "phys.org",
    "sciencedaily.com",
    "scientificamerican.com",
  ],
};

export type SearchPlan = { tier: Tier; query: string; includeDomains: string[] };

export function searchPlans(city: City, topic: Topic): SearchPlan[] {
  const c = CITIES[city];
  const t = TOPICS[topic];
  const local = city === "chiang-mai" ? CHIANG_MAI_LOCAL : [];
  return [
    {
      tier: "area",
      query: `${c.en} (${c.th}) news about ${t.query}`,
      includeDomains: [...local, ...THAILAND],
    },
    {
      tier: "country",
      query: `Thailand news about ${t.query}`,
      includeDomains: THAILAND,
    },
    {
      tier: "region",
      query: `Southeast Asia / ASEAN news about ${t.query}`,
      includeDomains: REGION,
    },
    {
      tier: "world",
      query: `Latest important news about ${t.query}`,
      includeDomains: [...WORLD_TOPIC[topic], ...WORLD_GENERAL],
    },
  ];
}

// How a listener's playlist mixes the geo ladder (share of clips).
export const LADDER_WEIGHT: Record<Tier, number> = {
  area: 3,
  country: 3,
  region: 2,
  world: 2,
};
