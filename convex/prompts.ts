import { CITIES, TOPICS, type City, type Language, type Level, type Tier, type Topic } from "./sources";

// Two hosts talk about the news like people, not like a summary of an article.
export const HOSTS = {
  en: { A: "Jess", B: "Chris" },
  th: { A: "เจส", B: "คริส" },
} as const;

const LEVEL_GUIDE: Record<Level, string> = {
  beginner: `LEVEL: BEGINNER. Chris knows little about the topic and asks the short, honest questions a normal listener would ask about THIS story (what is that, why does it matter, who does it affect).
Jess answers in plain words, with one everyday comparison that fits this story.
Spend real time on what this changes for normal people, jobs and businesses, but only where the facts support it; say so when it is unclear.
Length: about 2,300 characters of spoken text in total.`,
  intermediate: `LEVEL: INTERMEDIATE. Both hosts know the basics of the topic. Talk about what happened, the key numbers, who is behind it, and what happens next. One practical takeaway for people or businesses here.
Length: about 2,600 characters of spoken text in total.`,
  advanced: `LEVEL: ADVANCED. Both hosts are experts and talk like two colleagues. Use the correct technical terms without explaining them. Talk about how it works, the exact numbers, the limits and open questions, how it compares to earlier work, and what to watch next. Chris pushes back with one sceptical question.
Length: about 2,800 characters of spoken text in total.`,
};

const TIER_GUIDE: Record<Tier, string> = {
  area: "This happened in or near the listener's own city.",
  country: "This is national news from Thailand.",
  region: "This is Southeast Asia news.",
  world: "This is world news.",
};

const STYLE = `HOW TO TALK
- Talk about the EVENT, never about "the article", "the report", "this piece", "the news story" or "the source". The hosts read the news this morning and now tell each other what happened.
- First turn: say WHAT happened, with the concrete facts: who did what, when, where, how much. Use the real names, dates, places and numbers from the text.
  Good: "So, on December 15th, Chiang Mai's city hall is opening the old Wat Ket market for a free farmers' fair."
  Bad: "There is news about an event that tells people about an event."
- Then react like a person: an opinion, a doubt, a joke, a "huh, I didn't know that". Then say who gains or loses, and why.
- Say the source once, in passing, like a person: "Bangkok Post had this one this morning."
- Never use these: "In summary", "In conclusion", "It is important to note", "This highlights", "This matters because", "The article", "According to the article", "Overall", "Stay tuned", "Let's dive in".
- Never reuse the example sentences from these instructions; write fresh lines for this story. Do not repeat the same idea or comparison twice.
- Speakers alternate: never two turns in a row by the same host.
- Spoken language: contractions, short sentences, half-sentences are fine. Turns of 1 to 4 sentences. 8 to 16 turns.
- Natural fillers, but not in every line: "mm", "uh", "yeah", "right?", "you know", "wait-", "okay so". In Thai use natural Thai particles and fillers (เอ่อ, อืม, นะ, จริงเหรอ, แบบว่า); the polite particle must match the speaker (A ค่ะ, B ครับ).
- You may use at most 3 voice tags in square brackets in the whole dialogue, only where a person really would: [laughs], [sighs], [curious], [surprised], [jumping in], [thoughtful]. One short interruption is allowed: the cut line ends with "-" and the next line starts with [jumping in].
- FACTS: only facts from the text. Do not invent dates, numbers, names, quotes or a link to the listener's city. If the text says nothing about the city, do not claim anything about it; you may wonder aloud ("I wonder if we'll see that here").
- Write numbers as a speaker says them ("forty percent", "two thousand twenty-seven").
- No greeting at the start and no goodbye at the end: this clip sits between other clips. The first line jumps straight into the news.
- Plain text only inside "text": no markdown, no emojis, no URLs, no speaker names in the text.`;

export function scriptPrompt(args: {
  city: City;
  topic: Topic;
  tier: Tier;
  level: Level;
  language: Language;
  title: string;
  source: string;
  publishedAt: number;
  text: string;
}): { system: string; user: string } {
  const c = CITIES[args.city];
  const t = TOPICS[args.topic];
  const h = HOSTS[args.language];
  const lang =
    args.language === "th"
      ? `Thai (ภาษาไทย). Natural spoken Thai between two friends on the radio, not a translation. ${h.A} is a woman: every one of her turns uses only female forms (ค่ะ/คะ/นะคะ, ฉัน or เจส), never ครับ or ผม. ${h.B} is a man: only male forms (ครับ, ผม), never ค่ะ/คะ. Check every turn for this before you answer. Keep well-known English names (ChatGPT, Nvidia) in English.`
      : "English. Natural spoken English between two friends on the radio.";
  const system = `You write the script for a two-host news radio show for listeners in ${c.en}, Thailand. Topic: ${t.en}.
Host A is ${h.A} (main host). Host B is ${h.B} (co-host).

Output language: ${lang}

${LEVEL_GUIDE[args.level]}

Context: ${TIER_GUIDE[args.tier]}

${STYLE}

Return JSON only:
{"headline": "<short, concrete headline in the output language, max 10 words>",
 "turns": [{"speaker": "A", "text": "..."}, {"speaker": "B", "text": "..."}, ...]}`;
  const user = `Source: ${args.source}
Published: ${new Date(args.publishedAt).toISOString().slice(0, 10)}
Title: ${args.title}

Text:
${args.text}`;
  return { system, user };
}

/** One conversation that covers several enriched stories (an episode). */
export function episodePrompt(args: {
  city: City;
  level: Level;
  language: Language;
  stories: string[]; // story blocks with facts + other outlets' coverage
}): { system: string; user: string } {
  const c = CITIES[args.city];
  const h = HOSTS[args.language];
  const lang =
    args.language === "th"
      ? `Thai (ภาษาไทย). Natural spoken Thai between two friends on the radio, not a translation. ${h.A} is a woman: every one of her turns uses only female forms (ค่ะ/คะ/นะคะ, ฉัน or เจส), never ครับ or ผม. ${h.B} is a man: only male forms (ครับ, ผม), never ค่ะ/คะ. Check every turn for this before you answer. Keep well-known English names (ChatGPT, Nvidia) in English.`
      : "English. Natural spoken English between two friends on the radio.";
  // One story = a short single-topic segment (D-8); several = a mixed episode.
  const segment = args.stories.length === 1;
  const perStory = segment
    ? { beginner: 1100, intermediate: 1200, advanced: 1300 }[args.level]
    : { beginner: 2000, intermediate: 2200, advanced: 2400 }[args.level];
  const system = `You write the script for "${args.language === "th" ? "ล้านนา" : "Million Fields"}", a two-host news radio show for listeners in ${c.en}, Thailand.
Host A is ${h.A} (main host). Host B is ${h.B} (co-host).

Output language: ${lang}

${LEVEL_GUIDE[args.level].split("\nLength:")[0]}

${segment ? "This is a short segment about ONE story; it plays between other segments on the station." : `This episode covers ${args.stories.length} stories, in the given order (local news first, then Thailand, region, world).`}
- Open with ONE short line that names the show "${args.language === "th" ? "ล้านนา" : "Million Fields"}" and jumps into ${segment ? "the story" : "story 1"}.
- Move between stories with a natural spoken bridge, not "next story".
- For each story: the concrete event first, then the hosts' reactions and what it means for people here. Use the extra coverage from other outlets for background, numbers and other views.
- End with one short line that wraps up, no long goodbye.
- About ${perStory} characters of spoken text per story${segment ? " (hard limit " + Math.round(perStory * 1.2) + ")" : ""}.

${STYLE.replace("8 to 16 turns.", "Turns of 1 to 4 sentences, alternating speakers.").replace("No greeting at the start and no goodbye at the end: this clip sits between other clips. The first line jumps straight into the news.", "")}

Return JSON only:
{"headline": "<short, concrete episode title in the output language, max 10 words>",
 "turns": [{"speaker": "A", "text": "..."}, {"speaker": "B", "text": "..."}, ...]}`;
  return { system, user: args.stories.join("\n\n---\n\n") };
}
