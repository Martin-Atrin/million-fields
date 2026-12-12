// Playback + data logic of the radio. The UI (src/components/*) only renders
// what this hook returns. Contract for UI work: use the returned fields and
// actions; do not move Convex calls or audio control into components.
import { useMutation, useQuery } from "convex/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { STRINGS } from "./i18n";
import { deviceId, hasStoredSettings, loadSettings, storeSettings, type Settings } from "./profile";

export type Tier = "area" | "country" | "region" | "world";
export type Item = {
  id: string;
  headline: string;
  tier: Tier;
  source: string;
  stories?: { title: string; source: string; tier: Tier }[];
  url: string | null;
  durationSec: number;
};
export type Status = "idle" | "waiting" | "loading" | "playing" | "paused";
export type StatusLine = { text: string; tone: "info" | "error" } | null;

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

export function useRadio() {
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings());
  /** True until the listener confirms the first-visit setup. */
  const [firstVisit, setFirstVisit] = useState<boolean>(() => !hasStoredSettings());
  const [status, setStatus] = useState<Status>("idle");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const idRef = useRef<string>("");

  const t = STRINGS[settings.language];
  const playlist = useQuery(api.radio.station, settings);
  const headlines = useQuery(api.radio.headlines, { city: settings.city, topics: settings.topics });
  const saveProfile = useMutation(api.radio.saveProfile);
  const request = useMutation(api.podcast.requestEpisode);

  const items = (playlist?.items ?? []) as Item[];
  const itemsRef = useRef<Item[]>(items);
  itemsRef.current = items;
  const current = items.find((i) => i.id === currentId) ?? null;

  useEffect(() => {
    idRef.current = deviceId();
  }, []);

  const setSettings = useCallback((s: Settings) => setSettingsState(s), []);
  // Set by "Start listening": play as soon as the routed station is known
  // (still inside the click's user-activation window, so autoplay is allowed).
  const playOnReady = useRef(false);

  /** Save the first-visit setup, close the forced modal and start the radio. */
  const confirmSettings = useCallback((s: Settings) => {
    setSettingsState(s);
    storeSettings(s);
    setFirstVisit(false);
    playOnReady.current = true;
  }, []);

  useEffect(() => {
    if (!firstVisit) storeSettings(settings);
    document.documentElement.lang = settings.language;
    if (idRef.current) void saveProfile({ deviceId: idRef.current, ...settings }).catch(() => {});
  }, [settings, saveProfile, firstVisit]);

  useEffect(() => {
    if (playlist !== undefined) return setSlow(false);
    const timer = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(timer);
  }, [playlist]);

  const remaining = current ? items.length - items.findIndex((i) => i.id === current.id) - 1 : items.length;
  useEffect(() => {
    if (status !== "idle" && playlist && playlist.pending === 0 && remaining < 1)
      void request(settings).catch(() => {});
  }, [status, playlist?.pending, remaining, settings, request, playlist]);

  const start = useCallback((item: Item, offset = 0) => {
    const el = audioRef.current;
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

  useEffect(() => {
    audioRef.current?.pause();
    setCurrentId(null);
    setStatus((s) => (s === "idle" ? "idle" : "waiting"));
  }, [settings.city, settings.language, settings.level, settings.topics.join(",")]);

  useEffect(() => {
    if (playOnReady.current && items.length) {
      playOnReady.current = false;
      const { index, offset } = livePosition(items);
      start(items[index], offset);
      return;
    }
    if (status === "waiting" && items.length) {
      const { index, offset } = livePosition(items);
      start(items[index], offset);
    }
  }, [status, items, start, settings, firstVisit]);

  /** The one primary action: play / pause. */
  const toggle = useCallback(() => {
    const el = audioRef.current;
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
  }, [status, current, items, headlines, playlist, request, settings, start, t]);

  /** Rolling text: the current episode's stories, or the latest headlines. */
  const ticker = useMemo(() => {
    if (current) {
      const stories = (current.stories ?? []).map((h) => `${t.tiers[h.tier]}: ${h.title}`).join("   •   ");
      return `${t.nowPlaying} · ${current.headline}${stories ? `   •   ${stories}` : ""}`;
    }
    if (headlines?.length) return headlines.map((h) => `${t.tiers[h.tier]}: ${h.title}`).join("   •   ");
    return null;
  }, [current, headlines, t]);

  let line: StatusLine = null;
  if (notice) line = { text: notice, tone: "error" };
  else if (slow) line = { text: t.offline, tone: "error" };
  else if (status === "waiting" && playlist && !items.length)
    line = { text: headlines?.length || playlist.pending ? t.preparing : t.noNews, tone: "info" };
  else if (status === "playing" || status === "loading")
    line = { text: t.onAir(t.cities[settings.city], t.levels[settings.level]), tone: "info" };

  /** Spread on the one <audio> element the UI renders. */
  const audioProps = {
    ref: audioRef,
    preload: "auto" as const,
    onPlaying: () => setStatus("playing"),
    onWaiting: () => setStatus("loading"),
    onEnded: next,
    onError: () => {
      if (!currentId) return;
      setNotice(t.audioError);
      next();
    },
  };

  return {
    settings,
    setSettings,
    firstVisit,
    confirmSettings,
    strings: t,
    status,
    playing: status === "playing",
    busy: status === "loading" || status === "waiting",
    current,
    items,
    ticker,
    line,
    toggle,
    audioProps,
  };
}
