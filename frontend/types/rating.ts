export type InstructorRating = {
  provider: string;
  legacyId: number;
  firstName: string;
  lastName: string;
  department: string | null;
  avgRating: number | null;
  avgDifficulty: number | null;
  numRatings: number | null;
  wouldTakeAgainPercent: number | null;
  profileUrl: string;
};

export type RatingLookup = {
  status: "matched" | "ambiguous" | "not_found" | "unavailable" | "disabled";
  rating: InstructorRating | null;
};

export type RatingsMap = Record<string, RatingLookup>;
