"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CalendarOff } from "lucide-react";
import { Course } from "@/types/course";
import {
  DAY_NAMES,
  MeetingBlock,
  ScheduleConflict,
  courseLabel,
  formatHour,
  formatMin,
  parseCourseMeetings,
} from "@/lib/schedule";

type Props = {
  courses: Course[];
  conflicts: ScheduleConflict[];
};

type Entry = {
  course: Course;
  block: MeetingBlock;
  colorIdx: number;
};

type Lane = { entry: Entry; lane: number; lanes: number };

const HOUR_HEIGHT = 48;
const GUTTER = "2.75rem";

const PALETTE = [
  { bg: "bg-blue-500/15", border: "border-blue-500/60", text: "text-blue-300", dot: "bg-blue-400" },
  { bg: "bg-emerald-500/15", border: "border-emerald-500/60", text: "text-emerald-300", dot: "bg-emerald-400" },
  { bg: "bg-violet-500/15", border: "border-violet-500/60", text: "text-violet-300", dot: "bg-violet-400" },
  { bg: "bg-amber-500/15", border: "border-amber-500/60", text: "text-amber-300", dot: "bg-amber-400" },
  { bg: "bg-rose-500/15", border: "border-rose-500/60", text: "text-rose-300", dot: "bg-rose-400" },
  { bg: "bg-cyan-500/15", border: "border-cyan-500/60", text: "text-cyan-300", dot: "bg-cyan-400" },
];

// Assigns overlapping entries to side-by-side lanes within a day.
function lanesFor(entries: Entry[]): Lane[] {
  const sorted = [...entries].sort(
    (x, y) => x.block.startMin - y.block.startMin || x.block.endMin - y.block.endMin
  );
  const result: Lane[] = [];
  let cluster: Lane[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    if (cluster.length === 0) return;
    const lanes = Math.max(...cluster.map((l) => l.lane)) + 1;
    cluster.forEach((l) => (l.lanes = lanes));
    result.push(...cluster);
    cluster = [];
    laneEnds = [];
    clusterEnd = -1;
  };

  for (const entry of sorted) {
    if (cluster.length > 0 && entry.block.startMin >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= entry.block.startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(0);
    }
    laneEnds[lane] = entry.block.endMin;
    cluster.push({ entry, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, entry.block.endMin);
  }
  flush();
  return result;
}

export default function WeeklyCalendar({ courses, conflicts }: Props) {
  const todayIdx = (new Date().getDay() + 6) % 7; // Mon=0 ... Sun=6
  const [pickedDay, setPickedDay] = useState<number>(todayIdx);

  const entries = useMemo<Entry[]>(() => {
    const out: Entry[] = [];
    courses.forEach((course, idx) => {
      for (const m of parseCourseMeetings(course)) {
        out.push({ course, block: m.block, colorIdx: idx % PALETTE.length });
      }
    });
    return out;
  }, [courses]);

  const unscheduled = courses.filter(
    (c) => !entries.some((e) => e.course.CRN === c.CRN)
  );

  const dayCols = useMemo(() => {
    const used = new Set(entries.flatMap((e) => e.block.days));
    const cols = [0, 1, 2, 3, 4];
    if (used.has(5)) cols.push(5);
    if (used.has(6)) cols.push(6);
    return cols;
  }, [entries]);

  const { startHour, endHour, hours } = useMemo(() => {
    if (entries.length === 0) {
      return { startHour: 8, endHour: 18, hours: [] as number[] };
    }
    const min = Math.min(...entries.map((e) => e.block.startMin));
    const max = Math.max(...entries.map((e) => e.block.endMin));
    const startHour = Math.max(0, Math.floor(min / 60));
    const endHour = Math.min(24, Math.ceil(max / 60));
    const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
    return { startHour, endHour, hours };
  }, [entries]);

  const conflictKeys = useMemo(() => {
    const s = new Set<string>();
    for (const c of conflicts) {
      s.add(`${c.a.CRN}|${c.blockA.raw}`);
      s.add(`${c.b.CRN}|${c.blockB.raw}`);
    }
    return s;
  }, [conflicts]);

  const totalHeight = (endHour - startHour) * HOUR_HEIGHT;
  const mobileDay = dayCols.includes(pickedDay) ? pickedDay : dayCols[0] ?? 0;

  const gutter = (
    <div className="relative" style={{ height: totalHeight }}>
      {hours.map((h) => (
        <div
          key={h}
          className="absolute right-2 text-[10px] text-muted-foreground"
          style={{ top: (h - startHour) * HOUR_HEIGHT - 6 }}
        >
          {formatHour(h * 60)}
        </div>
      ))}
    </div>
  );

  const renderDay = (day: number) => {
    const lanes = lanesFor(entries.filter((e) => e.block.days.includes(day)));
    return (
      <div
        key={day}
        className="relative border-l border-[#2a2a2a]"
        style={{ height: totalHeight }}
      >
        {hours.map((h) => (
          <div
            key={h}
            className="absolute left-0 right-0 border-t border-[#2a2a2a]/50"
            style={{ top: (h - startHour) * HOUR_HEIGHT }}
          />
        ))}
        {lanes.map(({ entry, lane, lanes: laneCount }) => {
          const top = ((entry.block.startMin - startHour * 60) / 60) * HOUR_HEIGHT;
          const height = Math.max(
            ((entry.block.endMin - entry.block.startMin) / 60) * HOUR_HEIGHT,
            22
          );
          const width = 100 / laneCount;
          const isConflict = conflictKeys.has(
            `${entry.course.CRN}|${entry.block.raw}`
          );
          const p = PALETTE[entry.colorIdx];
          return (
            <div
              key={`${entry.course.CRN}-${entry.block.raw}`}
              title={`${entry.course.Title} — ${entry.block.raw}${
                entry.course.Room ? ` — ${entry.course.Room}` : ""
              }`}
              className={`absolute rounded-md border px-1.5 py-0.5 overflow-hidden ${p.bg} ${p.border} ${
                isConflict ? "ring-2 ring-red-500" : ""
              }`}
              style={{
                top,
                height,
                left: `calc(${lane * width}% + 1px)`,
                width: `calc(${width}% - 2px)`,
              }}
            >
              <p
                className={`text-[11px] font-semibold leading-tight ${p.text} flex items-center gap-1`}
              >
                {isConflict && (
                  <AlertTriangle className="h-3 w-3 shrink-0 text-red-400" />
                )}
                <span className="truncate">{courseLabel(entry.course)}</span>
              </p>
              {height >= 34 && (
                <p className="text-[10px] text-neutral-300 leading-tight truncate">
                  {formatMin(entry.block.startMin)}–{formatMin(entry.block.endMin)}
                </p>
              )}
              {height >= 48 && entry.course.Room && (
                <p className="text-[10px] text-muted-foreground truncate">
                  {entry.course.Room}
                </p>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  if (entries.length === 0 && unscheduled.length === 0) return null;

  const colTemplate = `${GUTTER} repeat(${dayCols.length}, minmax(0, 1fr))`;

  return (
    <div className="rounded-xl border border-[#2a2a2a] bg-[#0a0909] overflow-hidden">
      {/* legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 sm:px-4 pt-3">
        {courses.map((c, i) => (
          <span
            key={c.CRN}
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            <span className={`h-2.5 w-2.5 rounded-sm ${PALETTE[i % PALETTE.length].dot}`} />
            {courseLabel(c)}
          </span>
        ))}
      </div>

      {entries.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground text-center">
          No scheduled meeting times for the selected courses.
        </p>
      ) : (
        <>
          {/* mobile: day picker + single column */}
          <div className="md:hidden px-3 pt-3 pb-4">
            <div className="flex gap-1.5 mb-3">
              {dayCols.map((d) => (
                <button
                  key={d}
                  onClick={() => setPickedDay(d)}
                  className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition active:scale-95 ${
                    mobileDay === d
                      ? "bg-white text-black"
                      : "bg-[#1e1e1e] text-neutral-300 border border-[#2a2a2a] hover:border-white"
                  }`}
                >
                  {DAY_NAMES[d]}
                </button>
              ))}
            </div>
            <div
              className="grid"
              style={{ gridTemplateColumns: `${GUTTER} minmax(0, 1fr)` }}
            >
              {gutter}
              {renderDay(mobileDay)}
            </div>
          </div>

          {/* desktop: full week grid */}
          <div className="hidden md:block px-4 pb-4 pt-3">
            <div className="grid" style={{ gridTemplateColumns: colTemplate }}>
              <div className="border-b border-[#2a2a2a]" />
              {dayCols.map((d) => (
                <div
                  key={d}
                  className="border-b border-l border-[#2a2a2a] py-2 text-center text-xs font-medium text-muted-foreground"
                >
                  {DAY_NAMES[d]}
                </div>
              ))}
            </div>
            <div className="grid" style={{ gridTemplateColumns: colTemplate }}>
              {gutter}
              {dayCols.map(renderDay)}
            </div>
          </div>
        </>
      )}

      {/* unscheduled courses */}
      {unscheduled.length > 0 && (
        <div className="border-t border-[#2a2a2a] px-3 sm:px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarOff className="h-3.5 w-3.5" />
            No meeting time:
          </span>
          {unscheduled.map((c) => (
            <span
              key={c.CRN}
              title={c.Title}
              className="rounded-md border border-[#2a2a2a] bg-[#1e1e1e] px-2 py-0.5 text-xs text-neutral-300"
            >
              {courseLabel(c)} · {c.Mode || "TBA"}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
