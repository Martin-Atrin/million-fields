// Anonymous listener identity and settings. No accounts, no prompts.
// The device id lives in a long-lived first-party cookie and in localStorage,
// so clearing one of them does not lose the profile.

export type City = "chiang-mai" | "bangkok";
export type Language = "en" | "th";
export type Level = "beginner" | "intermediate" | "advanced";
export type Topic = "ai" | "agriculture" | "science";

export type Settings = { city: City; language: Language; level: Level; topics: Topic[] };

const ID_KEY = "hg_device";
const SETTINGS_KEY = "hg_settings";
const COOKIE_MAX_AGE = 400 * 24 * 3600; // browsers cap cookies at ~400 days

function readCookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${COOKIE_MAX_AGE}; Path=/; SameSite=Lax${
    location.protocol === "https:" ? "; Secure" : ""
  }`;
}

export function deviceId(): string {
  let id = readCookie(ID_KEY) ?? localStorage.getItem(ID_KEY);
  if (!id || id.length < 16) id = crypto.randomUUID();
  writeCookie(ID_KEY, id);
  localStorage.setItem(ID_KEY, id);
  return id;
}

export function defaultSettings(): Settings {
  const th = (navigator.languages ?? [navigator.language]).some((l) => l.toLowerCase().startsWith("th"));
  return { city: "chiang-mai", language: th ? "th" : "en", level: "beginner", topics: ["ai", "agriculture", "science"] };
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) return { ...defaultSettings(), ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {}
  return defaultSettings();
}

export function storeSettings(s: Settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function hasStoredSettings(): boolean {
  try {
    return localStorage.getItem(SETTINGS_KEY) !== null;
  } catch {
    return false;
  }
}
