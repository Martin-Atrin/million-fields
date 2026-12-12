import type { City, Language, Level, Topic } from "./profile";

type Strings = {
  brand: string;
  tagline: (city: string) => string;
  play: string;
  pause: string;
  settings: string;
  close: string;
  city: string;
  language: string;
  level: string;
  topics: string;
  preparing: string;
  noNews: string;
  offline: string;
  audioError: string;
  nowPlaying: string;
  onAir: (city: string, level: string) => string;
  setupTitle: string;
  setupBody: string;
  start: string;
  save: string;
  topicsHint: string;
  tickerIdle: string;
  demoQr: string;
  cities: Record<City, string>;
  levels: Record<Level, string>;
  topicNames: Record<Topic, string>;
  tiers: Record<"area" | "country" | "region" | "world", string>;
};

export const STRINGS: Record<Language, Strings> = {
  en: {
    brand: "Million Fields",
    tagline: (c) => `News radio for ${c}`,
    play: "Play",
    pause: "Pause",
    settings: "Settings",
    close: "Close",
    city: "City",
    language: "Language",
    level: "Level",
    topics: "Topics",
    preparing: "Tuning in to your station…",
    noNews: "No news collected yet for this city. Try again soon.",
    offline: "Cannot reach the station. Check your connection.",
    audioError: "This clip did not play. Skipping to the next one.",
    nowPlaying: "Now playing",
    onAir: (c, l) => `On air · ${c} · ${l}`,
    setupTitle: "Set up your radio",
    setupBody: "Choose your language, city, level and topics. You can change them later with the settings button.",
    start: "Start listening",
    save: "Save",
    topicsHint: "Choose one or more topics.",
    tickerIdle: "Tap the orb to tune in",
    demoQr: "FOR DEMO PURPOSES",
    cities: { "chiang-mai": "Chiang Mai", bangkok: "Bangkok" },
    levels: { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" },
    topicNames: { ai: "AI", agriculture: "Agriculture", science: "Science" },
    tiers: { area: "Local", country: "Thailand", region: "Southeast Asia", world: "World" },
  },
  th: {
    brand: "ล้านนา",
    tagline: (c) => `วิทยุข่าวสำหรับ${c}`,
    play: "เล่น",
    pause: "หยุด",
    settings: "ตั้งค่า",
    close: "ปิด",
    city: "เมือง",
    language: "ภาษา",
    level: "ระดับ",
    topics: "หัวข้อ",
    preparing: "กำลังจูนสถานีของคุณ…",
    noNews: "ยังไม่มีข่าวสำหรับเมืองนี้ ลองใหม่อีกครั้งเร็วๆ นี้",
    offline: "เชื่อมต่อสถานีไม่ได้ ตรวจสอบการเชื่อมต่อของคุณ",
    audioError: "คลิปนี้เล่นไม่ได้ กำลังข้ามไปคลิปถัดไป",
    nowPlaying: "กำลังเล่น",
    onAir: (c, l) => `กำลังออกอากาศ · ${c} · ${l}`,
    setupTitle: "ตั้งค่าวิทยุของคุณ",
    setupBody: "เลือกภาษา เมือง ระดับ และหัวข้อที่สนใจ เปลี่ยนได้ภายหลังที่ปุ่มตั้งค่า",
    start: "เริ่มฟัง",
    save: "บันทึก",
    topicsHint: "เลือกอย่างน้อยหนึ่งหัวข้อ",
    tickerIdle: "แตะลูกบอลเพื่อเริ่มฟัง",
    demoQr: "FOR DEMO PURPOSES",
    cities: { "chiang-mai": "เชียงใหม่", bangkok: "กรุงเทพฯ" },
    levels: { beginner: "เริ่มต้น", intermediate: "กลาง", advanced: "สูง" },
    topicNames: { ai: "AI", agriculture: "เกษตร", science: "วิทยาศาสตร์" },
    tiers: { area: "ท้องถิ่น", country: "ประเทศไทย", region: "เอเชียตะวันออกเฉียงใต้", world: "โลก" },
  },
};
