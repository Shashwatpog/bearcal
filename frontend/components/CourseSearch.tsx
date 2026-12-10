"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect, useState } from "react";

type Props = {
  onSearch: (query: string, mode: "keyword" | "crn" | "subjectClass" | "instructor") => void;
  term: string;
};

export default function CourseSearch({ onSearch, term }: Props) {
    const [activeTab, setActiveTab] = useState<"keyword" | "crn" | "subjectClass" | "instructor">("keyword");
    const [query, setQuery] = useState("");
    const [subject, setSubject] = useState("");
    const [classNumber, setClassNumber] =  useState("");
    const [instructorSubject, setInstructorSubject] = useState("");
    const [instructor, setInstructor] = useState("");
    const [subjects, setSubjects] = useState<string[]>([]);
    const [instructors, setInstructors] = useState<string[]>([]);
    const [classOptions, setClassOptions] = useState<{classNumber: string; title: string}[]>([]);

    useEffect(() => {
        setInstructorSubject("");
        setInstructor("");
        setSubject("");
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

    useEffect(() => {
        setClassNumber("");
        if (!term || !subject) {
            setClassOptions([]);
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
    }, [term, subject]);

    useEffect(() => {
        setInstructor("");
        if (!term || !instructorSubject) {
            setInstructors([]);
            return;
        }
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/instructors?term=${encodeURIComponent(term)}&subject=${encodeURIComponent(instructorSubject)}`)
            .then(res => res.json())
            .then(data => {
                const list: string[] = Array.isArray(data)
                    ? data.map((i: any) => i.instructor ?? i.Instructor).filter((s: string): s is string => typeof s === "string")
                    : [];
                setInstructors(list);
            })
            .catch(console.error);
    }, [term, instructorSubject]);

      const handleSearchClick = () => {
            if (activeTab === "subjectClass") {
            onSearch(`${subject}:${classNumber}`, "subjectClass");
            } else if (activeTab === "instructor") {
            onSearch(`${instructorSubject}:${instructor}`, "instructor");
            } else {
            onSearch(query, activeTab);
            }
        };

    return (
        <div className="space-y-4">
            <Label>Search Courses</Label>
            <Tabs
                value={activeTab}
                onValueChange={(val) => {
                setActiveTab(val as typeof activeTab);
                setQuery("");
                setSubject("");
                setClassNumber("");
                setInstructorSubject("");
                setInstructor("");
                }}
                className="w-full"
            >
                <TabsList className="grid grid-cols-2 sm:grid-cols-4 h-auto w-full mb-4 bg-stone-300 rounded-md overflow-hidden">
                <TabsTrigger className="text-black text-xs sm:text-sm py-2" value="keyword">Course Name</TabsTrigger>
                <TabsTrigger className="text-black text-xs sm:text-sm py-2" value="crn">Course Number</TabsTrigger>
                <TabsTrigger className="text-black text-xs sm:text-sm py-2" value="subjectClass">Subject + Class</TabsTrigger>
                <TabsTrigger className="text-black text-xs sm:text-sm py-2" value="instructor">Instructor</TabsTrigger>
                </TabsList>

                <TabsContent value="keyword">
                    <Input
                    placeholder="example : Introduction to Programming"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full h-10"
                    />
                </TabsContent>

                <TabsContent value="crn">
                    <Input
                    placeholder="Enter 5-digit course number (ex: 15712)"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full h-10"
                    />
                </TabsContent>

                <TabsContent value="subjectClass">
                    <div className="space-y-3">
                    <div className="space-y-2">
                    <Label>Subject</Label>
                    <Select
                        value={subject}
                        onValueChange={setSubject}
                        disabled={!term}
                    >
                        <SelectTrigger className="w-full h-10">
                            <SelectValue placeholder={term ? "Choose a subject" : "Select a term first"} />
                        </SelectTrigger>
                        <SelectContent className="max-w-[calc(100vw-2.5rem)]">
                            {subjects.map((s) => (
                                <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    </div>
                    <div className="space-y-2">
                    <Label>Class</Label>
                    <Select
                        value={classNumber}
                        onValueChange={setClassNumber}
                        disabled={!subject}
                    >
                        <SelectTrigger className="w-full h-10">
                            <SelectValue placeholder={subject ? "Choose a class" : "Select a subject first"} />
                        </SelectTrigger>
                        <SelectContent className="max-w-[calc(100vw-2.5rem)]">
                            {classOptions.map((o) => (
                                <SelectItem key={o.classNumber} value={o.classNumber}>
                                    {o.classNumber} — {o.title}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    </div>
                    </div>
                </TabsContent>

                <TabsContent value="instructor">
                    <div className="space-y-3">
                    <div className="space-y-2">
                    <Label>Subject</Label>
                    <Select
                        value={instructorSubject}
                        onValueChange={setInstructorSubject}
                        disabled={!term}
                    >
                        <SelectTrigger className="w-full h-10">
                            <SelectValue placeholder={term ? "Choose a subject" : "Select a term first"} />
                        </SelectTrigger>
                        <SelectContent className="max-w-[calc(100vw-2.5rem)]">
                            {subjects.map((s) => (
                                <SelectItem key={s} value={s}>{s}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    </div>
                    <div className="space-y-2">
                    <Label>Professor</Label>
                    <Select
                        value={instructor}
                        onValueChange={setInstructor}
                        disabled={!instructorSubject}
                    >
                        <SelectTrigger className="w-full h-10">
                            <SelectValue placeholder={instructorSubject ? "Choose a professor" : "Select a subject first"} />
                        </SelectTrigger>
                        <SelectContent className="max-w-[calc(100vw-2.5rem)]">
                            {instructors.map((i) => (
                                <SelectItem key={i} value={i}>{i}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    </div>
                    </div>
                </TabsContent>
            </Tabs>
            <Button
                className="w-full h-10 text-white bg-zinc-950 border-2 transition active:scale-95 duration-150 ease-in-out hover:opacity-90"
                onClick={handleSearchClick}
                disabled={
                (activeTab === "subjectClass" && (!subject.trim() || !classNumber.trim())) ||
                (activeTab === "instructor" && (!instructorSubject || !instructor)) ||
                ((activeTab === "keyword" || activeTab === "crn") && !query.trim())
                }
            >
                Search
            </Button>
        </div>
    );
}
