"use client";

import { useRef, useState, useEffect, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isVisibleLearningCourse } from "@/features/courses/catalogue-visibility";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { CourseCard } from "@/components/cards/course-card";
import { cn } from "@/lib/utils";
import type { Course } from "@/lib/api/services/courses";

interface CourseCarouselProps {
    title: string | ReactNode;
    courses: Course[];
    className?: string;
    showScrollButtons?: boolean;
    enrolledCourseIds?: Set<string>;
    intent?: "browse" | "continue";
}

export function CourseCarousel({ title, courses, className, showScrollButtons = true, enrolledCourseIds, intent = "browse" }: CourseCarouselProps) {
    const visibleCourses = courses.filter(course => isVisibleLearningCourse(course));
    const library = useVideoLibrary();
    const scrollRef = useRef<HTMLUListElement>(null);
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);
    useEffect(() => {
        const element = scrollRef.current;
        if (!element) return;
        const update = () => {
            setCanScrollLeft(element.scrollLeft > 1);
            setCanScrollRight(element.scrollLeft + element.clientWidth < element.scrollWidth - 1);
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(element);
        element.addEventListener("scroll", update, { passive: true });
        return () => { observer.disconnect(); element.removeEventListener("scroll", update); };
    }, [courses]);
    // A list that re-sorts once progress loads must start from its first card again.
    const order = visibleCourses.map((course) => course.courseId).join();
    useEffect(() => { if (scrollRef.current) scrollRef.current.scrollLeft = 0; }, [order]);
    function scroll(direction: number) {
        const element = scrollRef.current;
        if (!element) return;
        element.scrollBy({ left: direction * element.clientWidth * .85, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    }
    if (!visibleCourses.length) return null;
    return (
        <section className={cn("space-y-4", className)} aria-label={typeof title === "string" ? title : "Course modules"}>
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{title}</h2>
                {showScrollButtons && <div className="flex gap-2">
                    <Button type="button" variant="outline" size="icon" aria-label="Previous modules" onClick={() => scroll(-1)} disabled={!canScrollLeft}><ChevronLeft aria-hidden="true" /></Button>
                    <Button type="button" variant="outline" size="icon" aria-label="Next modules" onClick={() => scroll(1)} disabled={!canScrollRight}><ChevronRight aria-hidden="true" /></Button>
                </div>}
            </div>
            <ul ref={scrollRef} className="flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 pb-4 pt-1">
                {visibleCourses.map(course => <li key={course.courseId} className="flex w-[min(85vw,340px)] shrink-0 snap-start [&>article]:w-full"><CourseCard intent={intent} libraryModule={library.isSuccess ? (Array.isArray(library.data?.data) ? library.data.data.find(module => module.courseId === course.courseId) ?? null : null) : undefined} course={{ ...course, hasAccess: course.hasAccess || enrolledCourseIds?.has(course.courseId) }} /></li>)}
            </ul>
        </section>
    );
}
