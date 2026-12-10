"use client";

import { Course } from "@/types/course";
import { RatingsMap } from "@/types/rating";
import { splitInstructors } from "@/lib/instructor";
import { Card, CardContent } from "@/components/ui/card";
import InstructorRatingBlock from "@/components/InstructorRating";
import { Plus, Check, Clock, MapPin, CalendarDays } from "lucide-react";

type Props = {
  course: Course;
  isSelected: boolean;
  onToggle: () => void;
  ratings: RatingsMap;
};

export default function CourseCard({ course, isSelected, onToggle, ratings }: Props) {
  const instructors = splitInstructors(course.Instructor);
  const timeBlocks = (course.Time || "")
    .split("\n")
    .map((t) => t.trim())
    .filter((t) => t !== "");

  return (
    <Card className="transition-shadow hover:shadow-lg border border-gray-700 bg-[#181818] hover:border-white text-white rounded-xl h-full">
      <CardContent className="p-3 sm:p-4 flex flex-col h-full">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium tracking-wide text-muted-foreground pt-1.5">
            {course.Subject} {course.ClassNumber} · {course.Section}
          </p>
          <button
            onClick={onToggle}
            aria-label={isSelected ? "Remove course" : "Select course"}
            className={`shrink-0 rounded-full h-9 w-9 flex items-center justify-center transition active:scale-90 ${
              isSelected
                ? "bg-green-600 text-white hover:bg-green-700"
                : "bg-neutral-700 text-white hover:bg-neutral-600"
            }`}
          >
            {isSelected ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </button>
        </div>

        <h3 className="font-semibold text-base leading-tight mt-1">{course.Title}</h3>

        <p className="text-xs text-muted-foreground mt-1">
          CRN {course.CRN} · {course.Credits} credits
        </p>

        <div className="mt-2 space-y-1 text-xs text-neutral-300">
          {timeBlocks.map((t, i) => (
            <p key={i} className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              {t}
            </p>
          ))}
          {(course.Room || course.Mode) && (
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              {[course.Mode, course.Room].filter(Boolean).join(" | ") || "—"}
            </p>
          )}
          {course.Dates && (
            <p className="flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              {course.Dates.split("\n")[0]}
            </p>
          )}
        </div>

        {instructors.length > 0 && (
          <div className="mt-auto">
            <div className="border-t border-neutral-700 my-3" />
            <div className="space-y-4">
              {instructors.map((name) => (
                <InstructorRatingBlock key={name} name={name} lookup={ratings[name]} />
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
