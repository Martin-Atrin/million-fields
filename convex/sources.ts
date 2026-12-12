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

// ---------------------------------------------------------------------------
// Source allow-lists. Every entry is a bare domain (no scheme, no path) that
// publishes news articles in Thai or English. Subdomains are allowed when the
// news lives there (e.g. "spectrum.ieee.org"). Domains were checked live on
// 2026-12-12. Excluded on purpose: content farms, copy aggregators, portals
// (sanook, kapook), hard paywalls, tabloids, partisan/state PR outlets.
// ---------------------------------------------------------------------------

// Exa takes at most this many domains per includeDomains array.
export const MAX_INCLUDE_DOMAINS = 60;

// Area tier: Chiang Mai and Northern Thailand. Local media (TH/EN), northern
// universities (news pages), and the provincial administration.
export const CHIANG_MAI_LOCAL = [
  "chiangmaicitylife.com", // Citylife / CityNews, English daily local news
  "chiangmainews.co.th", // Chiang Mai News, Thai
  "lannernews.com", // Lanner, northern civic media
  "prachatham.com", // Prachatham News Network, Chiang Mai based
  "transbordernews.in.th", // Transborder News, northern border / ethnic issues
  "cmu.ac.th", // Chiang Mai University
  "mju.ac.th", // Maejo University (agriculture)
  "mfu.ac.th", // Mae Fah Luang University (Chiang Rai)
  "cmru.ac.th", // Chiang Mai Rajabhat University
  "up.ac.th", // University of Phayao
  "nu.ac.th", // Naresuan University (Phitsanulok)
  "chiangmai.go.th", // Chiang Mai provincial administration
];

// Area tier: Bangkok metro / urban affairs.
export const BANGKOK_LOCAL = [
  "bkmagazine.com", // BK Magazine, city living (EN)
  "urbancreature.co", // Urban Creature, Bangkok urban issues (TH)
  "uddc.net", // Chula Urban Design and Development Center
  "bangkok.go.th", // Bangkok Metropolitan Administration (BMA)
  "chula.ac.th", // Chulalongkorn University
  "mahidol.ac.th", // Mahidol University
  "kmutt.ac.th", // King Mongkut's University of Technology Thonburi
];

// Country tier: Thai national press, English and Thai language.
export const THAILAND = [
  // English
  "bangkokpost.com",
  "nationthailand.com",
  "thaipbsworld.com",
  "khaosodenglish.com",
  "prachataienglish.com",
  "thaienquirer.com",
  "thethaiger.com",
  // Thai: newspapers, broadcasters, digital newsrooms
  "thaipbs.or.th", // incl. The Active, Decode, Locals
  "thairath.co.th",
  "matichon.co.th",
  "matichonweekly.com",
  "khaosod.co.th", // incl. Technology Chaoban (agriculture)
  "dailynews.co.th",
  "thestandard.co",
  "prachatai.com",
  "workpointtoday.com",
  "pptvhd36.com",
  "tnnthailand.com",
  "amarintv.com",
  "springnews.co.th",
  "thematter.co",
  "themomentum.co",
  // Thai: business and economy
  "prachachat.net",
  "bangkokbiznews.com",
  "thansettakij.com",
  "posttoday.com",
  "infoquest.co.th",
  // Thai: investigative, policy, analysis
  "isranews.org",
  "tcijthai.com",
  "thaipublica.org",
  "the101.world",
  "waymagazine.org",
  "tdri.or.th",
];

// Country tier, per topic: Thai specialist sources.
export const THAILAND_TOPIC: Record<Topic, string[]> = {
  ai: [
    "blognone.com",
    "techsauce.co",
    "brandinside.asia",
    "techtalkthai.com",
    "beartai.com",
    "droidsans.com",
    "it24hrs.com",
    "spin9.me",
    "positioningmag.com",
    "marketingoops.com",
    "marketeeronline.co",
    "nectec.or.th", // NECTEC (national AI / electronics lab)
    "depa.or.th", // Digital Economy Promotion Agency
    "etda.or.th", // Electronic Transactions Development Agency (AI governance)
    "bdi.or.th", // Big Data Institute
  ],
  agriculture: [
    "moac.go.th", // Ministry of Agriculture and Cooperatives
    "doa.go.th", // Department of Agriculture
    "doae.go.th", // Department of Agricultural Extension
    "ricethailand.go.th", // Rice Department
    "oae.go.th", // Office of Agricultural Economics
    "arda.or.th", // Agricultural Research Development Agency
    "kasetkaoklai.com", // Kaset Kaoklai, farm news
    "foodfocusthailand.com", // Food Focus Thailand, food industry
    "ku.ac.th", // Kasetsart University
    "mju.ac.th", // Maejo University
    "biotec.or.th", // BIOTEC (agri biotech)
  ],
  science: [
    "nstda.or.th", // National Science and Technology Development Agency
    "nectec.or.th",
    "biotec.or.th",
    "mtec.or.th",
    "nanotec.or.th",
    "tsri.or.th", // Thailand Science Research and Innovation
    "nrct.go.th", // National Research Council of Thailand
    "nxpo.or.th", // Office of National Higher Education, Science, Research and Innovation Policy Council
    "mhesi.go.th", // Ministry of Higher Education, Science, Research and Innovation
    "narit.or.th", // National Astronomical Research Institute
    "gistda.or.th", // Space agency
    "slri.or.th", // Synchrotron Light Research Institute
    "nia.or.th", // National Innovation Agency
    "researchcafe.org", // Research Cafe (TSRI science communication)
    "spaceth.co", // Spaceth, Thai space news
    "hfocus.org", // Health Focus, health research news
    "chula.ac.th",
    "mahidol.ac.th",
    "kmutt.ac.th",
    "cmu.ac.th",
  ],
};

// Region tier: Southeast Asia and wider Asia, general news and analysis.
export const REGION = [
  // Pan-Asia
  "asia.nikkei.com",
  "channelnewsasia.com",
  "scmp.com",
  "thediplomat.com",
  "asiatimes.com",
  "eastasiaforum.org",
  "lowyinstitute.org", // The Interpreter
  "fulcrum.sg", // ISEAS Fulcrum
  "kontinentalist.com",
  "globalvoices.org",
  "reuters.com",
  // Singapore / Malaysia
  "straitstimes.com",
  "businesstimes.com.sg",
  "thestar.com.my",
  "freemalaysiatoday.com",
  "theedgemalaysia.com",
  // Indonesia / Philippines
  "thejakartapost.com",
  "jakartaglobe.id",
  "en.tempo.co",
  "rappler.com",
  "inquirer.net",
  "philstar.com",
  "bworldonline.com",
  // Mekong neighbours
  "e.vnexpress.net",
  "irrawaddy.com",
  "frontiermyanmar.net",
  "myanmar-now.org",
  "cambojanews.com",
  "cambodianess.com",
  "laotiantimes.com",
  // East and South Asia, Australia
  "japantimes.co.jp",
  "english.kyodonews.net",
  "koreaherald.com",
  "koreajoongangdaily.com",
  "taipeitimes.com",
  "thehindu.com",
  "indianexpress.com",
  "scroll.in",
  "abc.net.au",
];

// Region tier, per topic.
export const REGION_TOPIC: Record<Topic, string[]> = {
  ai: [
    "restofworld.org",
    "kr-asia.com",
    "techinasia.com",
    "e27.co",
    "technode.com",
    "techwireasia.com",
    "vulcanpost.com",
  ],
  agriculture: [
    "irri.org", // International Rice Research Institute
    "worldveg.org", // World Vegetable Center
    "worldfishcenter.org",
    "icrisat.org",
    "freshplaza.com", // incl. Asia produce trade (durian, longan)
    "fruitnet.com", // Asiafruit
    "mongabay.com",
    "eco-business.com",
    "dialogue.earth", // formerly The Third Pole / China Dialogue
    "mekongeye.com",
    "adb.org",
  ],
  science: [
    "scidev.net",
    "asianscientist.com",
    "natureasia.com",
    "asiaresearchnews.com",
    "mongabay.com",
    "eco-business.com",
    "dialogue.earth",
  ],
};

// World tier: international general news.
export const WORLD_GENERAL = [
  "reuters.com",
  "apnews.com",
  "bbc.com",
  "bbc.co.uk",
  "theguardian.com",
  "aljazeera.com",
  "npr.org",
  "dw.com",
  "france24.com",
  "rfi.fr",
  "euronews.com",
  "cnn.com",
  "cbc.ca",
  "pbs.org",
  "independent.co.uk",
  "axios.com",
  "semafor.com",
  "cnbc.com",
  "time.com",
  "vox.com",
  "propublica.org",
];

// World tier, per topic.
export const WORLD_TOPIC: Record<Topic, string[]> = {
  ai: [
    // Tech and AI newsrooms
    "technologyreview.com",
    "spectrum.ieee.org",
    "arstechnica.com",
    "theverge.com",
    "wired.com",
    "venturebeat.com",
    "techcrunch.com",
    "theregister.com",
    "zdnet.com",
    "engadget.com",
    "siliconangle.com",
    "fastcompany.com",
    "404media.co",
    "the-decoder.com",
    "techxplore.com",
    // Policy, research institutes
    "techpolicy.press",
    "algorithmwatch.org",
    "hai.stanford.edu",
    "news.mit.edu",
    "epoch.ai",
    // Lab and company news / research blogs
    "openai.com",
    "anthropic.com",
    "deepmind.google",
    "ai.meta.com",
    "blog.google",
    "research.google",
    "blogs.nvidia.com",
    "huggingface.co",
    "mistral.ai",
    "x.ai",
  ],
  agriculture: [
    // Research and multilateral bodies
    "fao.org",
    "cgiar.org",
    "irri.org",
    "cimmyt.org",
    "ifpri.org",
    "ifad.org",
    "wfp.org",
    "worldbank.org",
    "wri.org",
    // Agri and food newsrooms
    "agfundernews.com",
    "civileats.com",
    "modernfarmer.com",
    "agriculture.com", // Successful Farming
    "agweb.com",
    "farmprogress.com",
    "dtnpf.com",
    "fwi.co.uk", // Farmers Weekly (UK)
    "foodnavigator.com",
    "agnavigator.com",
    "fooddive.com",
    "foodtank.com",
    "world-grain.com",
    "oryza.com", // rice markets
    "thepacker.com",
    "freshplaza.com",
    "fruitnet.com",
    // Climate and environment desks
    "grist.org",
    "carbonbrief.org",
    "insideclimatenews.org",
  ],
  science: [
    "nature.com",
    "science.org",
    "newscientist.com",
    "scientificamerican.com",
    "quantamagazine.org",
    "sciencenews.org",
    "knowablemagazine.org",
    "theconversation.com",
    "undark.org",
    "nautil.us",
    "the-scientist.com",
    "phys.org",
    "medicalxpress.com",
    "eurekalert.org",
    "sciencedaily.com",
    "sciencealert.com",
    "livescience.com",
    "newatlas.com",
    "smithsonianmag.com",
    "nationalgeographic.com",
    "statnews.com",
    "chemistryworld.com",
    "physicsworld.com",
    "eos.org",
    "carbonbrief.org",
    "climatechangenews.com",
    "space.com",
    "spacenews.com",
    "skyandtelescope.org",
    "nasa.gov",
    "esa.int",
    "who.int",
  ],
};

// Area-tier local lists per city.
export const CITY_LOCAL: Record<City, string[]> = {
  "chiang-mai": CHIANG_MAI_LOCAL,
  bangkok: BANGKOK_LOCAL,
};

// Every vetted domain, de-duplicated.
export const ALL_DOMAINS: string[] = [
  ...new Set([
    ...CHIANG_MAI_LOCAL,
    ...BANGKOK_LOCAL,
    ...THAILAND,
    ...Object.values(THAILAND_TOPIC).flat(),
    ...REGION,
    ...Object.values(REGION_TOPIC).flat(),
    ...WORLD_GENERAL,
    ...Object.values(WORLD_TOPIC).flat(),
  ]),
];

// Merge lists in priority order, drop duplicates, cap at MAX_INCLUDE_DOMAINS.
function pickDomains(...lists: string[][]): string[] {
  return [...new Set(lists.flat())].slice(0, MAX_INCLUDE_DOMAINS);
}

export type SearchPlan = { tier: Tier; query: string; includeDomains: string[] };

export function searchPlans(city: City, topic: Topic): SearchPlan[] {
  const c = CITIES[city];
  const t = TOPICS[topic];
  return [
    {
      tier: "area",
      query: `${c.en} (${c.th}) news about ${t.query}`,
      includeDomains: pickDomains(CITY_LOCAL[city], THAILAND_TOPIC[topic], THAILAND),
    },
    {
      tier: "country",
      query: `Thailand news about ${t.query}`,
      includeDomains: pickDomains(THAILAND_TOPIC[topic], THAILAND),
    },
    {
      tier: "region",
      query: `Southeast Asia / ASEAN news about ${t.query}`,
      includeDomains: pickDomains(REGION_TOPIC[topic], REGION),
    },
    {
      tier: "world",
      query: `Latest important news about ${t.query}`,
      includeDomains: pickDomains(WORLD_TOPIC[topic], WORLD_GENERAL),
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
