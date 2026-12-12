# Million Fields · ล้านนา

**Local news radio that teaches you while you live your day.**
Press play in the car, on the train or over coffee. Two hosts talk you through
what happened in your city, your country, your region and the world, in Thai
or English, at your level.

Live: **https://million-fields.pages.dev**

> "Lanna" (ล้านนา), the old kingdom of Chiang Mai, means *a million rice fields*.
> Our goal is a million fields of interest: one for every listener.

---

## Why

Most news is made for people who sit and read. Most of our day is spent
moving: driving, commuting, waiting, cooking. Million Fields turns that time
into learning:

- **Background learning.** No screen, no scrolling. One tap and the radio is on.
- **Your level.** The same story is told three ways. *Beginner*: slow, plain
  words, the co-host asks the questions you would ask. *Intermediate*: the
  facts plus context. *Advanced*: numbers, actors, what is next.
- **Two languages.** Thai and English, written natively for each language,
  not translated. Good for Thai listeners who learn English and for people
  who learn Thai.
- **Local first.** Every station follows the ladder
  **area → country → region → world** (Chiang Mai → Thailand → Southeast Asia → world).
- **Your interests.** Pick AI, agriculture and/or science. The station plays
  only what you picked.

## Built with

| Provider | What we use | What it does in Million Fields |
|---|---|---|
| **xAI · Grok** | `grok-4.7` (Chat Completions, JSON mode) | Writes every show: a natural two-host dialogue per story, per level and per language. Facts first, then human reactions; native spoken Thai with correct male/female particles. |
| **Exa** | `/search` with domain allow-lists and date window · `/findSimilar` | Finds fresh news for each city × topic × geo tier from **259 vetted sources** (local Chiang Mai media, Thai national press, regional and world outlets). `findSimilar` enriches each story with other outlets' coverage, so the hosts can give background, numbers and other views. |
| **ElevenLabs** | Text to Dialogue, model `eleven_v4`, `language_code` `th` / `en`, audio tags | Voices the two hosts (Jess and Chris) as one natural conversation, with laughs, pauses and interruptions. `eleven_v4` is the model that speaks Thai. |
| **Convex** | Database, file storage, scheduler, crons, reactive queries, internal functions | The whole backend. Stores stories, scripts and the MP3s. Crons ingest news 4× a day. The scheduler staggers production. A reactive query **is the radio**: it routes each listener to a station and a shared clock position. |
| **Cloudflare** | Pages | Hosts the static web app at the edge. |
| Astro + React | Astro 7.5, React 19.3 island | The player: one big Play button, a headline ticker, a settings sheet. |
| SmoothUI · Lucide | WebGL orb, icon set | The Play orb and icons. |

## How it works

```
 Exa search ──▶ Convex: stories ──▶ Exa findSimilar (enrich)
  (cron 4×/day,   city × topic × tier          │
  259 sources)                                 ▼
                                   Grok 4.7: two-host script
                                   (level × language)
                                                │
                                                ▼
                                   ElevenLabs Text to Dialogue
                                   (eleven_v4, th / en)
                                                │
                                                ▼
                       Convex file storage: MP3 segment
                                                │
 Browser ◀── Convex query `radio:station` ──────┘
 (Play)      routes city × language × level × topics
             to a looping schedule on a shared clock
```

**It is a radio, not a playlist.** Audio is made ahead of time and stored in
Convex. When you press Play, the station query tells your browser which
segment is on air *right now* and at what second, so every listener of a
station hears the same thing, and playback starts at once. If your exact
station has no audio yet, routing falls back to the nearest station that has.

**Stations.** 2 cities × 2 languages × 3 levels × 3 topics = **36 single-topic
segments**, plus longer mixed episodes for listeners who pick every topic.

**Budget safety.** Listeners can never trigger generation. Only internal
Convex functions make audio, and a character budget guard protects the
ElevenLabs plan.

## Run it

```bash
npm ci
npx convex dev            # backend; set the keys below once
npm run dev               # web app on http://localhost:4321
```

Convex environment variables (set with `npx convex env set NAME`):
`EXA_API_KEY`, `XAI_API_KEY`, `XAI_MODEL` (`grok-4.7`), `ELEVENLABS_API_KEY`,
optional `TTS_MONTHLY_CHAR_BUDGET`.

Make audio for stations:

```bash
npx convex run ingest:runAll
npx convex run podcast:fill '{"plan":[{"city":"chiang-mai","language":"th","level":"beginner","topic":"ai","episodes":1,"stories":1}]}'
```

Deploy the web app:

```bash
PUBLIC_CONVEX_URL=<your convex url> npx astro build
npx wrangler pages deploy dist --project-name million-fields
```

## Roadmap

- **Now (hackathon):** Chiang Mai and Bangkok · Thai and English · 3 levels · AI, agriculture, science · shared-clock radio.
- **Next:**
  - **A million fields of interest:** from 3 topics to any topic a listener cares about.
  - **Interactive mode:** a short quiz after a story; earn stars to move up a level.
  - **Reading mode:** the hosts at lower volume over lo-fi music, for reading, working or studying.
  - **More cities and areas:** your station from your location (geolocation), more Thai provinces, then other countries.
  - **A much larger vetted source list** per city, topic and geo tier.
  - Continuous production: each news ingest also makes new segments.
  - Lock-screen and car controls (Media Session, CarPlay / Android Auto); offline download for the train.
- **Later:**
  - "Words you heard": a short vocabulary card after each segment.
  - Two topics of your own.
  - Bilingual mode: the same story in Thai, then in English.
