"use client";

import { use } from "react";
import { LearningPageHeader, LearningSurface } from "@/components/learning/learning-surface";
import { PlanLibraryBrowser } from "@/features/courses/components/plan-library-browser";

export default function CoursesPage({ searchParams }: { searchParams: Promise<{ search?: string | string[] }> }) {
    const { search } = use(searchParams);
    const term = typeof search === "string" ? search : "";
    return <LearningSurface width="wide">
        <LearningPageHeader title="Browse modules" />
        <PlanLibraryBrowser key={term} place="learner" initialSearch={term} />
    </LearningSurface>;
}
