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

// Summary strip shown above results when browsing a professor's classes.
export default function ProfessorHeader({ name, lookup }: Props) {
  if (lookup === undefined) {
    return (
      <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg p-4 animate-pulse space-y-2">
        <div className="h-5 w-48 rounded bg-neutral-700" />
        <div className="h-3 w-64 rounded bg-neutral-800" />
      </div>
    );
  }

  const rating = lookup.rating;
  const matched = lookup.status === "matched" && rating !== null;
  const reviewCount = rating?.numRatings ?? 0;

  return (
    <div className="bg-[#1e1e1e] border border-[#2a2a2a] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-lg font-semibold truncate">{name}</h3>
        <p className="text-xs text-muted-foreground">
          {matched && reviewCount > 0
            ? `${reviewCount} review${reviewCount === 1 ? "" : "s"} · professor-wide rating`
            : lookup.status === "ambiguous"
              ? "Several professors share this name on Rate My Professors"
              : "No ratings on Rate My Professors"}
        </p>
      </div>

      {matched && reviewCount > 0 ? (
        <div className="flex items-center gap-4 shrink-0">
          {rating.avgRating != null && (
            <div className="text-center">
              <p className={`text-xl font-bold leading-none ${ratingColor(rating.avgRating)}`}>
                {rating.avgRating.toFixed(1)}
                <span className="text-xs font-normal text-muted-foreground">/5</span>
              </p>
              <p className="text-[10px] text-muted-foreground mt-1">Quality</p>
            </div>
          )}
          <div className="text-center">
            <p className="text-xl font-bold leading-none">
              {rating.avgDifficulty != null ? `${rating.avgDifficulty.toFixed(1)}` : "—"}
              <span className="text-xs font-normal text-muted-foreground">/5</span>
            </p>
            <p className="text-[10px] text-muted-foreground mt-1">Difficulty</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold leading-none">
              {rating.wouldTakeAgainPercent != null ? `${Math.round(rating.wouldTakeAgainPercent)}%` : "—"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-1">Would retake</p>
          </div>
          <a
            href={rating.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition"
          >
            RMP <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      ) : (
        <a
          href={matched && rating ? rating.profileUrl : RMP_SCHOOL_SEARCH}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition shrink-0"
        >
          Rate My Professors <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}
