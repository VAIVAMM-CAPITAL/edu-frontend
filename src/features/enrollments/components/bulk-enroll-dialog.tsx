"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCourses } from "@/features/courses/hooks/use-courses";
import { useUsers } from "@/features/users/hooks/use-users";
import { useDebounce } from "@/hooks/use-debounce";
import { apiClient } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/error-message";
import { queryKeys } from "@/lib/query-keys";

const MODULE_PAGE = 50;

type BulkResult = { success: number; failed: number; errors: Array<{ userId: string; error: string }> };

/**
 * Platform admins enrol several people in one module with full access (no payment),
 * for example a company's staff. The API records each learner's own company.
 */
export function BulkEnrollDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const queryClient = useQueryClient();
    const [courseId, setCourseId] = useState("");
    const [moduleSearch, setModuleSearch] = useState("");
    const debouncedModule = useDebounce(moduleSearch, 300);
    const [search, setSearch] = useState("");
    const debounced = useDebounce(search, 300);
    const [selected, setSelected] = useState<Map<string, string>>(new Map());
    const courses = useCourses({ enabled: open, filters: { limit: MODULE_PAGE, search: debouncedModule.trim() || undefined } });
    const users = useUsers({ enabled: open && debounced.trim().length >= 2, filters: { search: debounced.trim(), role: "LEARNER", limit: 20 } });

    const reset = () => { setCourseId(""); setModuleSearch(""); setSearch(""); setSelected(new Map()); };
    const close = (value: boolean) => { if (!value) reset(); onOpenChange(value); };
    const toggle = (id: string, label: string) => setSelected((current) => {
        const next = new Map(current);
        if (next.has(id)) next.delete(id); else next.set(id, label);
        return next;
    });

    const enrol = useMutation({
        mutationFn: async () => (await apiClient.post<BulkResult>("/enrollments/bulk", { courseId, userIds: [...selected.keys()] })).data,
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all() });
            if (result.success) toast.success(`${result.success} ${result.success === 1 ? "person" : "people"} enrolled.`);
            if (result.failed) toast.message(`${result.failed} not enrolled: ${[...new Set(result.errors.map((entry) => entry.error))].join("; ")}.`);
            close(false);
        },
        onError: (error) => toast.error(apiErrorMessage(error, "Could not enrol these users. Please try again.")),
    });

    const courseOptions = ((courses.data?.data ?? []) as Array<{ courseId: string; title: string; status?: string }>).filter((course) => course.status !== "ARCHIVED");
    const moreModules = (courses.data?.pagination?.total ?? 0) > MODULE_PAGE;
    const people = users.data?.data ?? [];

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle>Enrol users</DialogTitle>
                    <DialogDescription>Gives the selected people full access to one module, without payment.</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="bulk-module">Module</Label>
                        <Input aria-label="Search modules" placeholder="Search modules by title" value={moduleSearch} onChange={(event) => setModuleSearch(event.target.value)} />
                        <Select value={courseId} onValueChange={setCourseId}>
                            <SelectTrigger id="bulk-module" aria-label="Module"><SelectValue placeholder={courses.isLoading ? "Loading modules…" : "Choose a module"} /></SelectTrigger>
                            <SelectContent>
                                {courseOptions.map((course) => (
                                    <SelectItem key={course.courseId} value={course.courseId}>{course.title}{course.status && course.status !== "PUBLISHED" ? ` (${course.status.toLowerCase()})` : ""}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {moreModules && <p className="text-xs text-muted-foreground">Showing the first {MODULE_PAGE} modules. Search to find others.</p>}
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="bulk-user-search">People</Label>
                        <Input id="bulk-user-search" placeholder="Search by name, email or account ID" value={search} onChange={(event) => setSearch(event.target.value)} />
                        <ul className="max-h-56 space-y-1 overflow-y-auto" aria-label="Search results">
                            {debounced.trim().length >= 2 && !users.isLoading && people.length === 0 && <li className="py-2 text-sm text-muted-foreground">No people found.</li>}
                            {people.map((person) => {
                                const name = [person.firstName, person.lastName].filter(Boolean).join(" ") || person.email;
                                const id = `bulk-user-${person.id}`;
                                return (
                                    <li key={person.id} className="flex items-center gap-2 rounded-md px-1 py-1.5">
                                        <Checkbox id={id} checked={selected.has(person.id)} onCheckedChange={() => toggle(person.id, name)} />
                                        <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer text-sm"><span className="font-medium">{name}</span> <span className="text-muted-foreground">{person.email}</span></label>
                                    </li>
                                );
                            })}
                        </ul>
                        {selected.size > 0 && <p className="text-sm text-muted-foreground" data-testid="bulk-selected">{selected.size} selected: {[...selected.values()].join(", ")}</p>}
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => close(false)}>Cancel</Button>
                    <Button onClick={() => enrol.mutate()} disabled={!courseId || selected.size === 0 || enrol.isPending}>
                        {enrol.isPending ? "Enrolling…" : `Enrol ${selected.size || ""}`.trim()}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
