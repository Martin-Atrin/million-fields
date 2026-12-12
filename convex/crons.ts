import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Search news before each of the 4 daily segments (06, 11, 16, 21 Bangkok time).
for (const [name, hourUTC] of [
  ["ingest-0600-ict", 23],
  ["ingest-1100-ict", 4],
  ["ingest-1600-ict", 9],
  ["ingest-2100-ict", 14],
] as const) {
  crons.daily(name, { hourUTC, minuteUTC: 0 }, internal.ingest.runAll, {});
}

export default crons;
