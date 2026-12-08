"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageLoader } from "@/components/ui/page-loader";
import { usePlans } from "@/features/plans/plans.api";
import { VideoLibrary } from "./video-library";

/** The same plan-based browsing on the public site and in the learner account. */
export function PlanLibraryBrowser({ place, initialSearch = "" }: { place: "public" | "learner"; initialSearch?: string }) {
    const [search, setSearch] = useState(initialSearch);
    const [planId, setPlanId] = useState("all");
    const plans = usePlans();
    const selected = plans.data?.data.find(plan => plan.planId === planId) ?? null;
    return <div className="space-y-4" data-testid="plan-library-browser">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row">
            <div className="relative flex-1 sm:max-w-lg">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="search" aria-label="Search modules, submodules or videos" placeholder="Search modules or videos" value={search} onChange={event => setSearch(event.target.value)} className="h-10 pl-9" />
            </div>
            <Select value={planId} onValueChange={setPlanId}>
                <SelectTrigger aria-label="Filter by plan" className="h-10 w-full sm:w-[240px]" disabled={plans.isLoading || plans.isError}><SelectValue placeholder="All plans" /></SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All plans</SelectItem>
                    {(plans.data?.data ?? []).map(plan => <SelectItem key={plan.planId} value={plan.planId}>{plan.name}</SelectItem>)}
                </SelectContent>
            </Select>
        </div>
        {plans.isLoading ? <PageLoader variant="section" label="Loading plans" /> : plans.isError ? <p role="alert" className="text-sm">Plans could not be loaded. <button type="button" className="underline" onClick={() => void plans.refetch()}>Try again</button></p> : <>
            {selected ? <p className="text-sm text-muted-foreground" data-testid="catalogue-selected-plan"><strong className="font-semibold text-foreground">{selected.name}</strong> · Included modules and submodules</p> : null}
            <VideoLibrary place={place} search={search} plan={selected} />
        </>}
    </div>;
}
