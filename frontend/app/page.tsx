"use client"

import TermSelect from "@/components/TermSelect";
import CourseSearch, { SearchParams } from "@/components/CourseSearch";
import ProfessorSearch from "@/components/ProfessorSearch";
import ProfessorHeader from "@/components/ProfessorHeader";
import CourseCard from "@/components/CourseCard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import WeeklyCalendar from "@/components/WeeklyCalendar";
import { Trash2, ChevronLeft, ChevronRight, Github, Twitter, AlertTriangle } from "lucide-react";
import { Course } from "@/types/course";
import { RatingsMap } from "@/types/rating";
import { splitInstructors } from "@/lib/instructor";
import { conflictsFor, describeConflict, findConflicts } from "@/lib/schedule";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import Link from "next/link";

export default function HomePage() {
  const [term, setTerm] = useState("");
  const [termError, setTermError] = useState("");
  const [results, setResults] = useState<Course[]>([]);
  const [selectedCourses, setSelectedCourses] = useState<Course[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [ratings, setRatings] = useState<RatingsMap>({});
  const [hasSearched, setHasSearched] = useState(false);
  const [activeProfessor, setActiveProfessor] = useState<string | null>(null);
  const RESULTS_PER_PAGE = 8;

  const conflicts = useMemo(() => findConflicts(selectedCourses), [selectedCourses]);

  // batch-fetch ratings for every distinct instructor in the current results;
  // one request per search, never per course
  useEffect(() => {
    const names = new Set<string>();
    results.forEach((c) => splitInstructors(c.Instructor).forEach((n) => names.add(n)));

    if (names.size === 0) {
      setRatings({});
      return;
    }

    const controller = new AbortController();
    fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/instructor-ratings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ names: [...names] }),
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => setRatings(data.ratings ?? {}))
      .catch((e) => {
        if (e.name !== "AbortError") console.error("ratings fetch error", e);
      });

    return () => controller.abort();
  }, [results]);

  useEffect(() => {
    const stored = localStorage.getItem("selectedCourses");
    if (stored) {
      try {
        setSelectedCourses(JSON.parse(stored));
      } catch {}
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("selectedCourses", JSON.stringify(selectedCourses));
  }, [selectedCourses]);

  const runSearch = async (params: SearchParams, professorName: string | null) => {
    if (!term || !term.trim()) {
      setTermError("Please select a term before searching.");
      return;
    }
    setTermError("");
    if (!params.q && !params.subject && !params.classNumber && !params.instructor) return;
    setActiveProfessor(professorName);
    try {
      const search = new URLSearchParams({ term });
      if (params.q) search.set("q", params.q);
      if (params.subject) search.set("subject", params.subject);
      if (params.classNumber) search.set("classNumber", params.classNumber);
      if (params.instructor) search.set("instructor", params.instructor);

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/search?${search}`);
      const data = await res.json();
      const filtered = Array.isArray(data)
        ? data.filter((c) => c && typeof c.CRN === "number")
        : data && typeof data.CRN === "number"
        ? [data]
        : [];

      setResults(filtered);
      setHasSearched(true);
      setCurrentPage(1);
    } catch (e) {
      console.error("search error", e);
    }
  };

  const handleSearch = (params: SearchParams) => runSearch(params, null);

  const handleProfessorSelect = (name: string) =>
    runSearch({ q: "", subject: "", classNumber: "", instructor: name }, name);

  const handleGenerateCalendar = async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          term,
          crns: selectedCourses.map((c) => c.CRN),
        }),
      });

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "calendar.ics";
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error("Failed to generate ICS", e);
    }
  };

  const toggleCourse = (course: Course) => {
    const removing = selectedCourses.some((c) => c.CRN === course.CRN);
    if (!removing) {
      const hits = conflictsFor(course, selectedCourses);
      if (hits.length > 0) {
        toast.error("Schedule conflict", {
          description:
            hits.length === 1
              ? describeConflict(hits[0])
              : `${describeConflict(hits[0])} (+${hits.length - 1} more)`,
        });
      }
    }
    setSelectedCourses((prev) =>
      removing
        ? prev.filter((c) => c.CRN !== course.CRN)
        : [...prev, course]
    );
  };

  const paginatedResults = results.slice(
    (currentPage - 1) * RESULTS_PER_PAGE,
    currentPage * RESULTS_PER_PAGE
  );

  const totalPages = Math.ceil(results.length / RESULTS_PER_PAGE);

  return (
  <main className="min-h-screen flex flex-col bg-[#0f0f0f] text-white relative">
    <header className="sticky top-0 z-40 w-full border-b border-[#2a2a2a] bg-[#0a0a0a]/80 backdrop-blur">
      <div className="max-w-6xl mx-auto flex h-14 items-center justify-between px-4">
        <h1 className="font-semibold tracking-tight">BearCal</h1>

        <div className="flex items-center gap-3">
          <Link
            href="https://github.com/Shashwatpog/bearcal"
            target="_blank"
            className="p-2 hover:text-blue-400 transition"
          >
            <Github className="h-5 w-5" />
            <span className="sr-only">GitHub</span>
          </Link>
          <Link
            href="https://x.com/sasquatchpog"
            target="_blank"
            className="p-2 hover:text-blue-400 transition"
          >
            <Twitter className="h-5 w-5" />
            <span className="sr-only">X</span>
          </Link>
        </div>
      </div>
    </header>

    <div className="flex flex-col items-center justify-center py-6 sm:py-10 px-4 flex-1">
      <div className="max-w-6xl w-full mx-auto space-y-8">
        <div>
          <h1 className="text-center text-2xl sm:text-3xl font-semibold tracking-tighter">
            University of Cincinnati Calendar Tool
          </h1>
          <p className="text-center text-md text-muted-foreground">
            Generate your course calendar in seconds :D
          </p>
        </div>

        <div className="w-full max-w-2xl mx-auto p-4 sm:p-8 bg-[#0a0909] rounded-xl shadow-xl border border-[#2a2a2a] space-y-6">
          <TermSelect
            selected={term}
            onSelect={(t) => {
              setTerm(t);
              setActiveProfessor(null);
              if (termError) setTermError("");
            }}
            error={termError} />
          <Tabs defaultValue="courses" className="w-full">
            <TabsList className="grid w-full grid-cols-2 h-auto">
              <TabsTrigger value="courses" className="py-2 text-xs sm:text-sm">Search Courses</TabsTrigger>
              <TabsTrigger value="professors" className="py-2 text-xs sm:text-sm">Browse Professors</TabsTrigger>
            </TabsList>
            <TabsContent value="courses" className="pt-4">
              <CourseSearch onSearch={handleSearch} term={term} />
            </TabsContent>
            <TabsContent value="professors" className="pt-4">
              <ProfessorSearch onSelect={handleProfessorSelect} term={term} />
            </TabsContent>
          </Tabs>
        </div>

        {results.length > 0 && (
          <div className="mt-8 space-y-4">
            <h2 className="text-xl font-semibold">Results:</h2>

            {activeProfessor && (
              <ProfessorHeader name={activeProfessor} lookup={ratings[activeProfessor]} />
            )}

            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
              {paginatedResults.map((course) => (
                <CourseCard
                  key={course.CRN}
                  course={course}
                  isSelected={selectedCourses.some((c) => c.CRN === course.CRN)}
                  ratings={ratings}
                  onToggle={() => toggleCourse(course)}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-4 mt-4">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10"
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft />
                </Button>
                <p className="text-md text-white">
                  Page {currentPage} of {totalPages}
                </p>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10"
                  onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                  disabled={currentPage === totalPages}
                >
                  <ChevronRight />
                </Button>
              </div>
            )}
          </div>
        )}

        {hasSearched && results.length === 0 && (
          <p className="text-center text-sm text-muted-foreground mt-8">
            No courses found — try a different search or filter.
          </p>
        )}

        {selectedCourses.length > 0 && (
          <div className="mt-8 space-y-4">
            <h2 className="text-xl font-semibold">Selected Courses:</h2>

            {conflicts.length > 0 && (
              <div className="rounded-lg border border-red-500/50 bg-red-950/30 p-3 sm:p-4 space-y-1">
                <p className="flex items-center gap-2 text-sm font-medium text-red-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Schedule conflict{conflicts.length > 1 ? "s" : ""} detected
                </p>
                {conflicts.slice(0, 5).map((c, i) => (
                  <p key={i} className="text-xs text-red-200/80 pl-6">
                    {describeConflict(c)}
                  </p>
                ))}
                {conflicts.length > 5 && (
                  <p className="text-xs text-red-200/60 pl-6">
                    +{conflicts.length - 5} more
                  </p>
                )}
              </div>
            )}

            <WeeklyCalendar courses={selectedCourses} conflicts={conflicts} />

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {selectedCourses.map((c) => (
                <div
                  key={c.CRN}
                  className="bg-[#1e1e1e] p-4 rounded-lg shadow border border-[#2a2a2a] hover:border-white"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h3 className="text-md font-medium">{c.Title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {c.Subject} {c.ClassNumber} • CRN: {c.CRN}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {c.Time} • {c.Room}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="size-9 shrink-0 bg-neutral-800 text-white hover:text-black"
                      onClick={() =>
                        setSelectedCourses((prev) =>
                          prev.filter((course) => course.CRN !== c.CRN)
                        )
                      }
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={handleGenerateCalendar}
              className="mt-4 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded transition"
            >
              Generate Calendar
            </button>
          </div>
        )}
      </div>
    </div>
    <footer className="border-t border-[#2a2a2a] bg-[#0a0a0a]/80">
      <div className="max-w-6xl mx-auto flex items-center justify-center py-4 px-4 text-sm text-gray-400 text-center">
        <p>{new Date().getFullYear()} BearCal · Built for Bearcats</p>
      </div>
    </footer>
  </main>
);
}
