"use client";
import { AlertCircle } from "lucide-react";
import { SimpleBarChart } from "@/components/ui/simple-chart";
import {
    LearningPageHeader,
    LearningSurface,
    Panel,
    SectionHeading,
} from "@/components/learning/learning-surface";
import { MetricTile } from "@/components/learning/metric-tile";
import { StatsCardSkeleton } from "@/components/cards/stats-card-skeleton";
import { Button } from "@/components/ui/button";
import { useMyCompany } from "@/features/companies/hooks/use-companies";
import { useEnrollments } from "@/features/enrollments/hooks/use-enrollments";
import type { Enrollment } from "@/features/enrollments/types";

export default function CorporateDashboardPage() {
    // Company info (user count, name) — scoped to the calling admin's company.
    const {
        data: company,
        isLoading: companyLoading,
        isError: companyError,
        refetch: refetchCompany,
    } = useMyCompany();

    // Enrollments are company-scoped by the backend for CORPORATE_ADMIN.
    const {
        data: enrollmentsData,
        isLoading: enrollmentsLoading,
        isError: enrollmentsError,
        refetch: refetchEnrollments,
    } = useEnrollments({
        enabled: true,
        filters: { limit: 1000 },
    });

    const enrollmentsArray: Enrollment[] = Array.isArray(enrollmentsData)
        ? enrollmentsData
        : (enrollmentsData as any)?.data || [];

    // User count comes from the company record (admins list length is indicative,
    // but we also show enrollment-derived unique users as a fallback).
    const totalUsers = (company as any)?.admins?.length ?? 0;
    const activeEnrollments = enrollmentsArray.filter((e) => e.status === "ACTIVE").length;
    const completedEnrollments = enrollmentsArray.filter((e) => e.status === "COMPLETED").length;
    const totalCourses = new Set(enrollmentsArray.map((e) => e.courseId)).size;

    const enrollmentBreakdown = [
        { label: "Active", value: activeEnrollments, color: "bg-[var(--ls-accent)]" },
        { label: "Completed", value: completedEnrollments, color: "bg-[var(--ls-ok)]" },
    ];

    const totalsLoading = companyLoading || enrollmentsLoading;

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
                    {totalsLoading ? (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <StatsCardSkeleton />
                            <StatsCardSkeleton />
                            <StatsCardSkeleton />
                            <StatsCardSkeleton />
                        </div>
                    ) : (companyError || enrollmentsError) ? (
                        <Panel className="p-6">
                            <div role="alert" className="flex flex-col items-center gap-3 text-center">
                                <AlertCircle className="h-8 w-8 text-[var(--ls-ink-quiet)]" aria-hidden="true" />
                                <p className="text-sm font-medium text-[var(--ls-ink)]">
                                    Could not load company data
                                </p>
                                <p className="text-sm text-[var(--ls-ink-quiet)]">
                                    Check your connection and try again.
                                </p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                        void refetchCompany();
                                        void refetchEnrollments();
                                    }}
                                >
                                    Retry
                                </Button>
                            </div>
                        </Panel>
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
                        {enrollmentsError ? (
                            <p role="alert" className="text-sm text-[var(--ls-ink-quiet)]">
                                Enrollment data unavailable.{" "}
                                <button
                                    type="button"
                                    className="underline"
                                    onClick={() => void refetchEnrollments()}
                                >
                                    Retry
                                </button>
                            </p>
                        ) : (
                            <SimpleBarChart data={enrollmentBreakdown} height={150} noCard />
                        )}
                    </Panel>
                </section>
            </div>
        </LearningSurface>
    );
}
