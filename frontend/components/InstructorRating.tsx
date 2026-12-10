"use client";

import { RatingLookup } from "@/types/rating";
import { ExternalLink } from "lucide-react";

const RMP_SCHOOL_SEARCH = "https://www.ratemyprofessors.com/search/professors/1086";

function ratingColor(score: number): string {
  if (score >= 4.0) return "text-green-400";
  if (score >= 3.0) return "text-orange-400";
  return "text-red-400";
}

type Props = {
  name: string;
  lookup: RatingLookup | undefined; // undefined = still loading
};

// Renders one instructor's professor-wide RMP summary inside a course card.
// Non-matched states never display anything resembling a score.
export default function InstructorRatingBlock({ name, lookup }: Props) {
  if (lookup === undefined) {
    return (
      <div className="animate-pulse space-y-2">
        <div className="flex justify-between">
          <p className="text-sm font-semibold">{name}</p>
          <div className="h-4 w-10 rounded bg-neutral-700" />
        </div>
        <div className="h-3 w-24 rounded bg-neutral-800" />
        <div className="h-3 w-full rounded bg-neutral-800" />
      </div>
    );
  }

  if (lookup.status === "disabled" || lookup.status === "unavailable") {
    return (
      <div>
        <p className="text-sm font-semibold">{name}</p>
        <p className="text-xs text-muted-foreground">Instructor</p>
      </div>
    );
  }

  if (lookup.status === "not_found" || lookup.status === "ambiguous" || !lookup.rating) {
    return (
      <div className="space-y-1">
        <p className="text-sm font-semibold">{name}</p>
        <p className="text-xs text-muted-foreground">
          {lookup.status === "ambiguous"
            ? "Several professors share this name"
            : "No ratings found"}
        </p>
        <a
          href={RMP_SCHOOL_SEARCH}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition"
        >
          Search on Rate My Professors <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    );
  }

  const { rating } = lookup;
  const reviewCount = rating.numRatings ?? 0;

  if (reviewCount === 0) {
    return (
      <div className="space-y-1">
        <p className="text-sm font-semibold">{name}</p>
        <p className="text-xs text-muted-foreground">No ratings yet on Rate My Professors</p>
        <a
          href={rating.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition"
        >
          Rate My Professors <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold truncate">{name}</p>
        {rating.avgRating != null && (
          <p className={`text-sm font-bold shrink-0 ${ratingColor(rating.avgRating)}`}>
            {rating.avgRating.toFixed(1)}
            <span className="text-xs font-normal text-muted-foreground">/5</span>
          </p>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {reviewCount} review{reviewCount === 1 ? "" : "s"}
      </p>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <div>
          <p className="text-xs text-muted-foreground">Difficulty</p>
          <p className="text-sm font-medium">
            {rating.avgDifficulty != null ? `${rating.avgDifficulty.toFixed(1)}/5` : "—"}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Would retake</p>
          <p className="text-sm font-medium">
            {rating.wouldTakeAgainPercent != null ? `${Math.round(rating.wouldTakeAgainPercent)}%` : "—"}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <a
          href={rating.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition"
        >
          Rate My Professors <ExternalLink className="h-3 w-3" />
        </a>
        <p className="text-[10px] text-neutral-500">professor-wide</p>
      </div>
    </div>
  );
}
