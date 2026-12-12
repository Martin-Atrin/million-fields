import { ConvexProvider, ConvexReactClient, useMutation, useQuery } from "convex/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { STRINGS } from "../lib/i18n";
import { deviceId, loadSettings, storeSettings, type Settings as SettingsT } from "../lib/profile";
import Settings from "./Settings";

const convex = new ConvexReactClient(import.meta.env.PUBLIC_CONVEX_URL as string);

export default function RadioApp() {
  return (
    <ConvexProvider client={convex}>
      <Radio />
    </ConvexProvider>
  );
}

type Item = {
  id: string;
  headline: string;
  topic?: string;
  tier: "area" | "country" | "region" | "world";
  source: string;
  stories?: { title: string; source: string; tier: Item["tier"] }[];
  url: string | null;
  durationSec: number;
};

type Status = "idle" | "waiting" | "loading" | "playing" | "paused";

/** Radio feel: start where the "station" is now, from the wall clock. */
function livePosition(items: Item[]): { index: number; offset: number } {
  const total = items.reduce((s, i) => s + Math.max(i.durationSec, 1), 0);
  let t = (Date.now() / 1000) % total;
  for (let index = 0; index < items.length; index++) {
    const d = Math.max(items[index].durationSec, 1);
    if (t < d) return { index, offset: Math.max(0, t - 2) };
    t -= d;
  }
  return { index: 0, offset: 0 };
}

function Radio() {
  const [settings, setSettings] = useState<SettingsT>(() => loadSettings());
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const idRef = useRef<string>("");

  const t = STRINGS[settings.language];
  const playlist = useQuery(api.radio.episodes, settings);
  const headlines = useQuery(api.radio.headlines, { city: settings.city, topics: settings.topics });
  const saveProfile = useMutation(api.radio.saveProfile);
  const request = useMutation(api.podcast.requestEpisode);

  const items = (playlist?.items ?? []) as Item[];
  const itemsRef = useRef<Item[]>(items);
  itemsRef.current = items;
  const current = items.find((i) => i.id === currentId) ?? null;

  // Identity + profile: silent, no prompts.
  useEffect(() => {
    idRef.current = deviceId();
  }, []);
  useEffect(() => {
    storeSettings(settings);
    document.documentElement.lang = settings.language;
    if (idRef.current) void saveProfile({ deviceId: idRef.current, ...settings }).catch(() => {});
  }, [settings, saveProfile]);

  // A slow or failed connection shows a message instead of a dead button.
  useEffect(() => {
    if (playlist !== undefined) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [playlist]);

  // Keep a little audio ahead of the listener (made on demand, budget-capped).
  const remaining = current ? items.length - items.findIndex((i) => i.id === current.id) - 1 : items.length;
  useEffect(() => {
    if (status !== "idle" && playlist && playlist.pending === 0 && remaining < 1) void request(settings).catch(() => {});
  }, [status, playlist?.pending, remaining, settings, request, playlist]);

  const start = useCallback((item: Item, offset = 0) => {
    const el = audio.current;
    if (!el || !item.url) return;
    setCurrentId(item.id);
    setStatus("loading");
    el.src = item.url;
    el.currentTime = offset;
    el.play().catch(() => setStatus("paused"));
  }, []);

  const next = useCallback(() => {
    const list = itemsRef.current;
    if (!list.length) return setStatus("waiting");
    const at = list.findIndex((i) => i.id === currentId);
    start(list[(at + 1) % list.length]);
  }, [currentId, start]);

  // Settings change: the station changes, stop the old clip.
  useEffect(() => {
    audio.current?.pause();
    setCurrentId(null);
    setStatus((s) => (s === "idle" ? "idle" : "waiting"));
  }, [settings.city, settings.language, settings.level, settings.topics.join(",")]);

  // Waiting for the first clip: start as soon as it is ready.
  useEffect(() => {
    if (status === "waiting" && items.length) {
      const { index, offset } = livePosition(items);
      start(items[index], offset);
    }
  }, [status, items, start]);

  const onPlay = () => {
    const el = audio.current;
    if (!el) return;
    setNotice(null);
    if (status === "playing" || status === "loading") {
      el.pause();
      return setStatus("paused");
    }
    if (status === "paused" && current) {
      el.play().catch(() => setStatus("paused"));
      return;
    }
    if (!items.length) {
      if (!headlines?.length && !playlist?.pending) return setNotice(t.noNews);
      void request(settings).catch(() => {});
      return setStatus("waiting");
    }
    const { index, offset } = livePosition(items);
    start(items[index], offset);
  };

  // Ticker text: the current story, or the latest headlines before play.
  const ticker = useMemo(() => {
    if (current) {
      const stories = (current.stories ?? []).map((h) => `${t.tiers[h.tier]}: ${h.title}`).join("   •   ");
      return `${t.nowPlaying} · ${current.headline}${stories ? `   •   ${stories}` : ""}`;
    }
    if (headlines?.length) return headlines.map((h) => `${t.tiers[h.tier]}: ${h.title}`).join("   •   ");
    return null;
  }, [current, headlines, t]);

  let line: { text: string; tone: "info" | "error" } | null = null;
  if (notice) line = { text: notice, tone: "error" };
  else if (slow) line = { text: t.offline, tone: "error" };
  else if (status === "waiting" && playlist && !items.length)
    line = { text: headlines?.length || playlist.pending ? t.preparing : t.noNews, tone: "info" };
  else if (items.length) line = { text: t.upNext(items.length), tone: "info" };

  const playing = status === "playing";
  const busy = status === "loading" || status === "waiting";

  return (
    <div className="stage" data-playing={playing}>
      <div className="wash" aria-hidden="true" />
      <header className="topbar">
        <span className="brand">{t.tagline(t.cities[settings.city])}</span>
        <button type="button" className="icon-button" onClick={() => setOpen(true)} aria-label={t.settings}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path
              d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm8.1-2.3.1-1.2-.1-1.2 2-1.6-2-3.4-2.4 1a8 8 0 0 0-2-1.2L15.4 3h-3.9l-.4 2.6a8 8 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6-.1 1.2.1 1.2-2 1.6 2 3.4 2.4-1a8 8 0 0 0 2 1.2l.4 2.6h3.9l.4-2.6a8 8 0 0 0 2-1.2l2.4 1 2-3.4-2.1-1.6Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </header>

      <main className="center">
        <button
          type="button"
          className="play"
          data-state={status}
          aria-label={playing || busy ? t.pause : t.play}
          aria-busy={busy}
          onClick={onPlay}
        >
          <svg className="play-ring" viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="92" filter="url(#rough)" />
          </svg>
          {busy ? (
            <span className="spinner" aria-hidden="true" />
          ) : playing ? (
            <svg viewBox="0 0 24 24" className="play-icon" aria-hidden="true">
              <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="play-icon" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
            </svg>
          )}
        </button>

        <div className="ticker" aria-live="polite">
          {ticker ? (
            <div className="ticker-track" key={ticker}>
              <span>{ticker}</span>
              <span aria-hidden="true">{ticker}</span>
            </div>
          ) : (
            <p className="ticker-empty">{t.play}</p>
          )}
        </div>

        <p className="status-line" data-tone={line?.tone ?? "info"}>
          {line?.text ?? " "}
        </p>
      </main>

      <audio
        ref={audio}
        preload="auto"
        onPlaying={() => setStatus("playing")}
        onWaiting={() => setStatus("loading")}
        onEnded={next}
        onError={() => {
          if (!currentId) return;
          setNotice(t.audioError);
          next();
        }}
      />

      <Settings open={open} settings={settings} onChange={setSettings} onClose={() => setOpen(false)} />

      <svg width="0" height="0" className="defs" aria-hidden="true">
        <filter id="rough">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="6" />
        </filter>
      </svg>
    </div>
  );
}
