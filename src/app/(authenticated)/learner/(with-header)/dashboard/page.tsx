"use client";
import { MembershipCard } from "@/features/plans/components/membership-card";
import { useMemo } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CourseCarousel } from "@/components/ui/course-carousel";
import { CourseCarouselSkeleton } from "@/components/ui/course-carousel-skeleton";
import { ContinueWatchingCarousel } from "@/components/ui/continue-watching-carousel";
import { WelcomeHero } from "@/features/onboarding/welcome-hero";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { LearningSurface, Panel } from "@/components/learning/learning-surface";
import { useEnrollments } from "@/features/enrollments/hooks/use-enrollments";
import { useCourses } from "@/features/courses/hooks/use-courses";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { isVisibleLearningCourse } from "@/features/courses/catalogue-visibility";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { continueCandidates } from "@/features/courses/continue-learning";
import { useContinueLearning } from "@/features/courses/hooks/use-continue-learning";
import { useAuthStore } from "@/lib/store/auth-store";

export default function LearnerDashboardPage() {
    const { user, isHydrated } = useAuthStore();
    const { data: enrollmentsData, isLoading: enrollmentsLoading } = useEnrollments({
        enabled: isHydrated && !!user?.id,
        filters: {
            userId: user?.id,
            limit: 100,
        },
    });
    const { data: allCourses, isLoading: coursesLoading } = useCourses({
        enabled: true,
        filters: { status: "PUBLISHED", limit: 30 },
    });
    const { data: categories, isLoading: categoriesLoading } = useCategories();

    const library = useVideoLibrary();
    const candidates = useMemo(() => continueCandidates(
        enrollmentsData?.data ?? [], allCourses?.data ?? [], library.data?.data ?? [],
    ), [enrollmentsData, allCourses, library.data]);
    const continuing = useContinueLearning(candidates);
    const continueLearning = continuing.courses;

    // Genuinely newest first. The page previously showed two differently
    // labelled slices of the same unsorted list.
    const recentlyAdded = useMemo(() => {
        if (!allCourses?.data) return [];
        return allCourses.data.filter(isVisibleLearningCourse)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
            .slice(0, 10);
    }, [allCourses]);


    const categoryCarousels = useMemo(() => {
        if (!categories || categories.length === 0 || !allCourses?.data) return [];
        return categories.slice(0, 3).map((category) => ({
            category,
            courses: allCourses.data
                .filter((c) => c.categoryId === category.categoryId && isVisibleLearningCourse(c))
                .slice(0, 10),
            key: category.categoryId,
        }));
    }, [categories, allCourses]);

    const hasNoEnrolments =
        !enrollmentsLoading && enrollmentsData?.data && enrollmentsData.data.length === 0;

    if (coursesLoading || categoriesLoading) {
        return (
            <LearningSurface width="wide">
                <Skeleton className="mb-6 aspect-[21/9] w-full rounded-lg" />
                <div className="space-y-6">
                    <CourseCarouselSkeleton title="Continue learning" />
                    <CourseCarouselSkeleton title="Recently added" />
                </div>
            </LearningSurface>
        );
    }

    return (
        <LearningSurface
            width="wide"
            bleed={<WelcomeHero />}
        >
            <div className="space-y-6">
                <MembershipCard />
                {(enrollmentsLoading || library.isLoading || continuing.isLoading) && <CourseCarouselSkeleton title="Continue learning" />}
                {(library.isError || continuing.isError) && <p role="alert" className="text-sm text-[var(--ls-ink-quiet)]">Continue learning could not be loaded. <button type="button" className="underline" onClick={() => { void library.refetch(); void continuing.retry(); }}>Try again</button></p>}
                {continueLearning.length > 0 ? (
                    <section aria-label="Continue learning">
                        <ContinueWatchingCarousel courses={continueLearning} />
                    </section>
                ) : null}

                {recentlyAdded.length > 0 ? (
                    <section aria-label="Recently added">
                        <CourseCarousel title="Recently added" courses={recentlyAdded} />
                    </section>
                ) : null}

                {categoryCarousels.map(({ category, courses }) => {
                    if (courses.length === 0) return null;
                    return (
                        <section
                            key={category.categoryId}
                            aria-label={`Browse ${category.name}`}
                        >
                            <CourseCarousel
                                title={`Browse ${category.name}`}
                                courses={courses}
                            />
                        </section>
                    );
                })}

                {hasNoEnrolments ? (
                    <Panel>
                        <EmptyState
                            title="Start Your Learning Journey"
                            description="Explore our collection of courses and begin your path to success"
                            icon={<BookOpen className="h-12 w-12" />}
                        />
                        <div className="flex justify-center pb-8">
                            <Link href="/courses">
                                <Button size="lg" className="gap-2">
                                    <BookOpen aria-hidden="true" className="h-5 w-5" />
                                    Browse All Courses
                                </Button>
                            </Link>
                        </div>
                    </Panel>
                ) : null}
            </div>
        </LearningSurface>
    );
}
