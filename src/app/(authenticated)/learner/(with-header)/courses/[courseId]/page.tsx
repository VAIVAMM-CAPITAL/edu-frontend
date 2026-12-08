"use client";

import { use } from "react";
import "@/features/prime-landing/PrimeLandingStyles.module.css";
import { ModuleDetail } from "@/features/courses/components/module-detail";
import { Footer } from "@/features/prime-landing/components/ui/Footer";

export default function CourseDetailPage({ params }: { params: Promise<{ courseId: string }> }) {
    const { courseId } = use(params);
    return <ModuleDetail key={courseId} courseId={courseId} place="learner" footer={<div className="primeLanding"><Footer /></div>} />;
}
