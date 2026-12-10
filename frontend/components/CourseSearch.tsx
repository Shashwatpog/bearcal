"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect, useState } from "react";

export type SearchParams = {
  q: string;
  subject: string;
  classNumber: string;
  instructor: string;
};

type Props = {
  onSearch: (params: SearchParams) => void;
  term: string;
};

export default function CourseSearch({ onSearch, term }: Props) {
    const [query, setQuery] = useState("");
    const [subject, setSubject] = useState("");
    const [classNumber, setClassNumber] = useState("");
    const [instructor, setInstructor] = useState("");
    const [subjects, setSubjects] = useState<string[]>([]);
    const [classOptions, setClassOptions] = useState<{classNumber: string; title: string}[]>([]);
    const [instructors, setInstructors] = useState<string[]>([]);

    useEffect(() => {
        setSubject("");
        setClassNumber("");
        setInstructor("");
        if (!term) {
            setSubjects([]);
            return;
        }
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/subjects?term=${encodeURIComponent(term)}`)
            .then(res => res.json())
            .then(data => {
                const list: string[] = Array.isArray(data)
                    ? data.map((s: any) => s.subject ?? s.Subject).filter((s: string): s is string => typeof s === "string")
                    : [];
                setSubjects(list);
            })
            .catch(console.error);
    }, [term]);

    // class options + (subject/class-scoped) professor list cascade off the subject
    useEffect(() => {
        setClassNumber("");
        setInstructor("");
        if (!term || !subject) {
            setClassOptions([]);
            setInstructors([]);
            return;
        }
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/class-numbers?term=${encodeURIComponent(term)}&subject=${encodeURIComponent(subject)}`)
            .then(res => res.json())
            .then(data => {
                const list = Array.isArray(data)
                    ? data.map((o: any) => ({
                        classNumber: o.classNumber ?? o.ClassNumber,
                        title: o.title ?? o.Title,
                    })).filter((o: {classNumber: string; title: string}) => typeof o.classNumber === "string" && o.classNumber !== "")
                    : [];
                setClassOptions(list);
            })
            .catch(console.error);
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/instructors?term=${encodeURIComponent(term)}&subject=${encodeURIComponent(subject)}`)
            .then(res => res.json())
            .then(data => {
                const list: string[] = Array.isArray(data)
                    ? data.map((i: any) => i.instructor ?? i.Instructor).filter((s: string): s is string => typeof s === "string")
                    : [];
                setInstructors(list);
            })
            .catch(console.error);
    }, [term, subject]);

    // once a class is picked, narrow the professor list to that class's instructors
    useEffect(() => {
        setInstructor("");
        if (!term || !subject || !classNumber) return;
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/instructors?term=${encodeURIComponent(term)}&subject=${encodeURIComponent(subject)}&classNumber=${encodeURIComponent(classNumber)}`)
            .then(res => res.json())
            .then(data => {
                const list: string[] = Array.isArray(data)
                    ? data.map((i: any) => i.instructor ?? i.Instructor).filter((s: string): s is string => typeof s === "string")
                    : [];
                setInstructors(list);
            })
            .catch(console.error);
    }, [term, subject, classNumber]);

    const canSearch = query.trim() !== "" || subject !== "" || classNumber !== "" || instructor !== "";

    return (
        <div className="space-y-4">
            <div className="space-y-2">
            <Label>Search Courses</Label>
            <Input
                placeholder="Course name or CRN (ex: Data Structures or 15712)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full h-10"
            />
            </div>

            <div className="space-y-2">
            <Label className="text-muted-foreground">Narrow by <span className="text-xs">(optional)</span></Label>
            <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                <Select
                    value={subject}
                    onValueChange={setSubject}
                    disabled={!term}
                >
                    <SelectTrigger className="w-full h-10">
                        <SelectValue placeholder={term ? "Subject" : "Select a term first"} />
                    </SelectTrigger>
                    <SelectContent className="max-w-[calc(100vw-2.5rem)]">
                        {subjects.map((s) => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                </div>

                {subject && (
                    <div className="flex-1">
                    <Select
                        value={classNumber}
                        onValueChange={setClassNumber}
                    >
                        <SelectTrigger className="w-full h-10">
                            <SelectValue placeholder="Class" />
                        </SelectTrigger>
                        <SelectContent className="max-w-[calc(100vw-2.5rem)]">
                            {classOptions.map((o) => (
                                <SelectItem key={o.classNumber} value={o.classNumber}>
                                    {subject} {o.classNumber} — {o.title}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    </div>
                )}

                <div className="flex-1">
                <Select
                    value={instructor}
                    onValueChange={setInstructor}
                    disabled={!subject}
                >
                    <SelectTrigger className="w-full h-10">
                        <SelectValue placeholder={subject ? "Professor" : "Pick a subject first"} />
                    </SelectTrigger>
                    <SelectContent className="max-w-[calc(100vw-2.5rem)]">
                        {instructors.map((i) => (
                            <SelectItem key={i} value={i}>{i}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                </div>
            </div>
            </div>

            <Button
                className="w-full h-10 text-white bg-zinc-950 border-2 transition active:scale-95 duration-150 ease-in-out hover:opacity-90"
                onClick={() => onSearch({ q: query.trim(), subject, classNumber, instructor })}
                disabled={!canSearch}
            >
                Search
            </Button>
        </div>
    );
}
