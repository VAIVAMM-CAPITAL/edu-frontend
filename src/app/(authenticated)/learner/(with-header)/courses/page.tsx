"use client";

import { LearningPageHeader, LearningSurface } from "@/components/learning/learning-surface";
import { PlanLibraryBrowser } from "@/features/courses/components/plan-library-browser";

export default function CoursesPage() {
    return <LearningSurface width="wide">
        <LearningPageHeader title="Browse modules" />
        <PlanLibraryBrowser place="learner" />
    </LearningSurface>;
}
