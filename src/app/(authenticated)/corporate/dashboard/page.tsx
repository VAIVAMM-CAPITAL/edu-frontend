"use client";
import { SimpleBarChart } from "@/components/ui/simple-chart";
import {
    LearningPageHeader,
    LearningSurface,
    Panel,
    SectionHeading,
} from "@/components/learning/learning-surface";
import { MetricTile } from "@/components/learning/metric-tile";
import { StatsCardSkeleton } from "@/components/cards/stats-card-skeleton";
import { getQueryGate, QueryStatusPanel, type QueryGate } from "@/components/ui/query-status-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyCompanyUsers } from "@/features/companies/hooks/use-companies";
import { useEnrollments } from "@/features/enrollments/hooks/use-enrollments";

/** Worst state wins: a failure or offline pause is shown over a still-loading sibling. */
function combineGates(gates: QueryGate[]): QueryGate {
    if (gates.every((gate) => gate === "ready")) return "ready";
    if (gates.includes("error")) return "error";
    if (gates.includes("offline")) return "offline";
    return "loading";
}

export default function CorporateDashboardPage() {
    // Counts come from pagination totals; the backend scopes every query to the admin's company.
    const users = useMyCompanyUsers({ filters: { limit: 1 } });
    const active = useEnrollments({ filters: { status: "ACTIVE", limit: 1 } });
    const completed = useEnrollments({ filters: { status: "COMPLETED", limit: 1 } });
    // The backend caps a page at 50, so this is the distinct courses in the latest 50 enrolments.
    const enrollments = useEnrollments({ filters: { limit: 50 } });

    const gateOf = (query: { status: "loading" | "error" | "success"; fetchStatus: "fetching" | "paused" | "idle"; data?: unknown }) =>
        getQueryGate({ status: query.status, fetchStatus: query.fetchStatus, hasData: !!query.data });
    const totalsGate = combineGates([gateOf(users), gateOf(active), gateOf(completed), gateOf(enrollments)]);
    const breakdownGate = combineGates([gateOf(active), gateOf(completed)]);
    const retry = (...queries: Array<{ refetch: () => Promise<unknown> }>) => () => {
        queries.forEach((query) => void query.refetch());
    };

    const totalUsers: number = users.data?.pagination?.total ?? 0;
    const activeEnrollments: number = active.data?.pagination?.total ?? 0;
    const completedEnrollments: number = completed.data?.pagination?.total ?? 0;
    const totalCourses = new Set((enrollments.data?.data ?? []).map((e) => e.courseId)).size;

    const enrollmentBreakdown = [
        { label: "Active", value: activeEnrollments, color: "bg-[var(--ls-accent)]" },
        { label: "Completed", value: completedEnrollments, color: "bg-[var(--ls-ok)]" },
    ];

    return (
        <LearningSurface width="wide">
            <LearningPageHeader
                eyebrow="Company overview and analytics"
                title="Corporate dashboard"
                description="Manage your team's learning, track enrollment progress, and monitor analytics."
            />

            <div className="space-y-6">
                <section aria-labelledby="totals-heading" className="space-y-3">
                    <SectionHeading id="totals-heading" title="Company totals" />
                    {totalsGate === "loading" ? (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <StatsCardSkeleton />
                            <StatsCardSkeleton />
                            <StatsCardSkeleton />
                            <StatsCardSkeleton />
                        </div>
                    ) : totalsGate === "offline" || totalsGate === "error" ? (
                        <QueryStatusPanel
                            gate={totalsGate}
                            noun="company data"
                            onRetry={retry(users, active, completed, enrollments)}
                        />
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <MetricTile
                                label="Total users"
                                value={totalUsers.toLocaleString()}
                                hint="Employees in your company"
                            />
                            <MetricTile
                                label="Active enrolments"
                                value={activeEnrollments.toLocaleString()}
                                hint="Current course enrollments"
                            />
                            <MetricTile
                                label="Completed"
                                value={completedEnrollments.toLocaleString()}
                                hint="Completed enrollments"
                            />
                            <MetricTile
                                label="Courses assigned"
                                value={totalCourses.toLocaleString()}
                                hint="Total courses assigned"
                            />
                        </div>
                    )}
                </section>

                <section aria-labelledby="breakdown-heading" className="space-y-3">
                    <SectionHeading
                        id="breakdown-heading"
                        title="Enrolment status breakdown"
                    />
                    <Panel className="p-4">
                        {breakdownGate === "loading" ? (
                            <Skeleton className="h-[150px] w-full" />
                        ) : breakdownGate === "ready" ? (
                            <SimpleBarChart data={enrollmentBreakdown} height={150} noCard />
                        ) : (
                            <p role="alert" className="text-sm text-[var(--ls-ink-quiet)]">
                                {breakdownGate === "offline"
                                    ? "You're offline. Reconnect to load enrolment data."
                                    : "Enrollment data unavailable."}{" "}
                                <button
                                    type="button"
                                    className="underline"
                                    onClick={retry(active, completed)}
                                >
                                    Retry
                                </button>
                            </p>
                        )}
                    </Panel>
                </section>
            </div>
        </LearningSurface>
    );
}
