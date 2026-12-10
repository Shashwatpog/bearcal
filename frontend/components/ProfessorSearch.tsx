"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";

type Props = {
  onSelect: (professor: string) => void;
  term: string;
};

const MAX_SHOWN = 100;

export default function ProfessorSearch({ onSelect, term }: Props) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState("");
    const [professors, setProfessors] = useState<string[]>([]);

    useEffect(() => {
        setSelected("");
        setSearch("");
        if (!term) {
            setProfessors([]);
            return;
        }
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/instructors?term=${encodeURIComponent(term)}`)
            .then(res => res.json())
            .then(data => {
                const list: string[] = Array.isArray(data)
                    ? data.map((i: any) => i.instructor ?? i.Instructor).filter((s: string): s is string => typeof s === "string")
                    : [];
                setProfessors(list);
            })
            .catch(console.error);
    }, [term]);

    // manual filtering keeps the rendered list capped - the full term list can
    // hold a thousand+ names, too many DOM nodes for a popover on mobile
    const shown = useMemo(() => {
        const s = search.trim().toLowerCase();
        const list = s ? professors.filter((p) => p.toLowerCase().includes(s)) : professors;
        return list.slice(0, MAX_SHOWN);
    }, [professors, search]);

    return (
        <div className="space-y-2">
            <Label>Browse Professors</Label>
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        disabled={!term}
                        className="w-full h-10 justify-between font-normal"
                    >
                        <span className="truncate">
                            {selected || (term ? "Search professors..." : "Select a term first")}
                        </span>
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    align="start"
                    className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2.5rem)] p-0"
                >
                    <Command shouldFilter={false}>
                        <CommandInput
                            placeholder="Type a professor's name..."
                            value={search}
                            onValueChange={setSearch}
                        />
                        <CommandList className="max-h-64">
                            <CommandEmpty>No professors found.</CommandEmpty>
                            <CommandGroup>
                                {shown.map((name) => (
                                    <CommandItem
                                        key={name}
                                        value={name}
                                        onSelect={() => {
                                            setSelected(name);
                                            setOpen(false);
                                            onSelect(name);
                                        }}
                                    >
                                        <Check className={`mr-2 h-4 w-4 ${selected === name ? "opacity-100" : "opacity-0"}`} />
                                        {name}
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
            <p className="text-xs text-muted-foreground">
                Pick a professor to see their rating and every class they teach this term.
            </p>
        </div>
    );
}
