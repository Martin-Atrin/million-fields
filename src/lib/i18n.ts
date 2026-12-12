import type { City, Language, Level, Topic } from "./profile";

type Strings = {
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
  upNext: (n: number) => string;
  cities: Record<City, string>;
  levels: Record<Level, string>;
  topicNames: Record<Topic, string>;
  tiers: Record<"area" | "country" | "region" | "world", string>;
};

export const STRINGS: Record<Language, Strings> = {
  en: {
    tagline: (c) => `News radio for ${c}`,
    play: "Play",
    pause: "Pause",
    settings: "Settings",
    close: "Close",
    city: "City",
    language: "Language",
    level: "Level",
    topics: "Topics",
    preparing: "Preparing your first story. This takes about a minute.",
    noNews: "No news collected yet for this city. Try again soon.",
    offline: "Cannot reach the station. Check your connection.",
    audioError: "This clip did not play. Skipping to the next one.",
    nowPlaying: "Now playing",
    upNext: (n) => (n === 1 ? "1 story ready" : `${n} stories ready`),
    cities: { "chiang-mai": "Chiang Mai", bangkok: "Bangkok" },
    levels: { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" },
    topicNames: { ai: "AI", agriculture: "Agriculture", science: "Science" },
    tiers: { area: "Local", country: "Thailand", region: "Southeast Asia", world: "World" },
  },
  th: {
    tagline: (c) => `วิทยุข่าวสำหรับ${c}`,
    play: "เล่น",
    pause: "หยุด",
    settings: "ตั้งค่า",
    close: "ปิด",
    city: "เมือง",
    language: "ภาษา",
    level: "ระดับ",
    topics: "หัวข้อ",
    preparing: "กำลังเตรียมข่าวแรกของคุณ ใช้เวลาประมาณหนึ่งนาที",
    noNews: "ยังไม่มีข่าวสำหรับเมืองนี้ ลองใหม่อีกครั้งเร็วๆ นี้",
    offline: "เชื่อมต่อสถานีไม่ได้ ตรวจสอบการเชื่อมต่อของคุณ",
    audioError: "คลิปนี้เล่นไม่ได้ กำลังข้ามไปคลิปถัดไป",
    nowPlaying: "กำลังเล่น",
    upNext: (n) => `พร้อมแล้ว ${n} ข่าว`,
    cities: { "chiang-mai": "เชียงใหม่", bangkok: "กรุงเทพฯ" },
    levels: { beginner: "เริ่มต้น", intermediate: "กลาง", advanced: "สูง" },
    topicNames: { ai: "AI", agriculture: "เกษตร", science: "วิทยาศาสตร์" },
    tiers: { area: "ท้องถิ่น", country: "ประเทศไทย", region: "เอเชียตะวันออกเฉียงใต้", world: "โลก" },
  },
};
