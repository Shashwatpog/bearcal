import { Course } from "@/types/course";

// Mirrors backend/utils/ics.go parsing: Time holds newline-separated blocks
// like "MoWeFr 12:00PM - 12:50PM"; Dates holds "MM/DD/YYYY - MM/DD/YYYY" per line.

export type MeetingBlock = {
  days: number[]; // 0=Mon ... 6=Sun
  startMin: number; // minutes since midnight
  endMin: number;
  raw: string;
};

export type DateRange = { startMs: number; endMs: number };

export type CourseMeeting = {
  block: MeetingBlock;
  range: DateRange | null;
};

export type ScheduleConflict = {
  day: number;
  a: Course;
  b: Course;
  blockA: MeetingBlock;
  blockB: MeetingBlock;
  overlapStart: number;
  overlapEnd: number;
};

const DAY_CODES: Record<string, number> = {
  Mo: 0,
  Tu: 1,
  We: 2,
  Th: 3,
  Fr: 4,
  Sa: 5,
  Su: 6,
};

export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const BLOCK_RE =
  /^([A-Za-z]{2,})\s+(\d{1,2}:\d{2}\s?[AP]M)\s*-\s*(\d{1,2}:\d{2}\s?[AP]M)/i;

function extractDays(raw: string): number[] {
  const days: number[] = [];
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const d = DAY_CODES[raw.slice(i, i + 2)];
    if (d !== undefined) days.push(d);
  }
  return days;
}

function parseClock(s: string): number | null {
  const m = s.replace(/\s/g, "").match(/^(\d{1,2}):(\d{2})(AM|PM)$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return h * 60 + parseInt(m[2], 10);
}

function parseBlockLine(line: string): MeetingBlock | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.includes("tba") || lower.includes("asynchronous")) return null;
  const m = trimmed.match(BLOCK_RE);
  if (!m) return null;
  const days = extractDays(m[1]);
  const startMin = parseClock(m[2]);
  const endMin = parseClock(m[3]);
  if (days.length === 0 || startMin === null || endMin === null) return null;
  if (endMin <= startMin) return null;
  return { days, startMin, endMin, raw: trimmed };
}

function parseDateLine(line: string | undefined): DateRange | null {
  if (!line) return null;
  const parts = line.split(" - ").map((s) => s.trim());
  if (parts.length !== 2) return null;
  const toMs = (s: string): number | null => {
    const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return null;
    return new Date(+m[3], +m[1] - 1, +m[2]).getTime();
  };
  const startMs = toMs(parts[0]);
  const endMs = toMs(parts[1]);
  if (startMs === null || endMs === null) return null;
  return { startMs, endMs };
}

// Banner exports one Dates line per Time line; when the counts match we pair
// them so part-of-term (8-week) courses don't false-positive on conflicts.
export function parseCourseMeetings(course: Course): CourseMeeting[] {
  const timeLines = (course.Time || "").split("\n");
  const dateLines = (course.Dates || "").split("\n");
  const pairDates = dateLines.length === timeLines.length;
  const firstRange = parseDateLine(dateLines[0]);

  const seen = new Set<string>();
  const meetings: CourseMeeting[] = [];
  timeLines.forEach((line, i) => {
    const trimmed = line.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    const block = parseBlockLine(trimmed);
    if (!block) return;
    const range = pairDates
      ? parseDateLine(dateLines[i]) ?? firstRange
      : firstRange;
    meetings.push({ block, range });
  });
  return meetings;
}

function rangesOverlap(a: DateRange | null, b: DateRange | null): boolean {
  if (!a || !b) return true; // unknown dates -> assume overlap, never hide a real conflict
  return a.startMs <= b.endMs && b.startMs <= a.endMs;
}

export function findConflicts(courses: Course[]): ScheduleConflict[] {
  const meetings = courses.flatMap((course) =>
    parseCourseMeetings(course).map((m) => ({ course, ...m }))
  );
  const conflicts: ScheduleConflict[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < meetings.length; i++) {
    for (let j = i + 1; j < meetings.length; j++) {
      const m1 = meetings[i];
      const m2 = meetings[j];
      if (m1.course.CRN === m2.course.CRN) continue;
      if (!rangesOverlap(m1.range, m2.range)) continue;
      for (const day of m1.block.days) {
        if (!m2.block.days.includes(day)) continue;
        const overlapStart = Math.max(m1.block.startMin, m2.block.startMin);
        const overlapEnd = Math.min(m1.block.endMin, m2.block.endMin);
        if (overlapStart >= overlapEnd) continue;
        const key = `${m1.course.CRN}|${m2.course.CRN}|${day}|${overlapStart}|${overlapEnd}`;
        if (seen.has(key)) continue;
        seen.add(key);
        conflicts.push({
          day,
          a: m1.course,
          b: m2.course,
          blockA: m1.block,
          blockB: m2.block,
          overlapStart,
          overlapEnd,
        });
      }
    }
  }
  return conflicts;
}

export function conflictsFor(
  candidate: Course,
  existing: Course[]
): ScheduleConflict[] {
  return findConflicts([candidate, ...existing]).filter(
    (c) => c.a.CRN === candidate.CRN || c.b.CRN === candidate.CRN
  );
}

export function formatMin(min: number): string {
  const h24 = Math.floor(min / 60);
  const m = min % 60;
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

export function formatHour(min: number): string {
  const h24 = Math.floor(min / 60);
  const ampm = h24 >= 12 ? "PM" : "AM";
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h} ${ampm}`;
}

export function courseLabel(c: Course): string {
  return `${c.Subject} ${c.ClassNumber}`;
}

export function describeConflict(c: ScheduleConflict): string {
  return `${courseLabel(c.a)} overlaps ${courseLabel(c.b)} on ${
    DAY_NAMES[c.day]
  } ${formatMin(c.overlapStart)}–${formatMin(c.overlapEnd)}`;
}
