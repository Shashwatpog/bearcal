// mirrors backend rmp.SplitInstructors: team-taught sections store combined
// strings like "Judith Dexheimer,\nJaroslaw Meller"
export function splitInstructors(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split("\n")
    .map((part) => part.trim().replace(/,$/, "").trim())
    .filter((name) => name !== "" && !name.toUpperCase().startsWith("TBA"));
}
