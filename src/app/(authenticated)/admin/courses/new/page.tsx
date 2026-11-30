"use client";
/**
 * /admin/courses/new — redirects to the shared instructor course wizard.
 * Previously this route was missing and the literal "new" was fetched as a
 * course id (GET /api/courses/new → 404).
 */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageLoader } from "@/components/ui/page-loader";

export default function AdminCoursesNewPage() {
    const router = useRouter();
    useEffect(() => {
        router.replace("/instructor/courses/new");
    }, [router]);
    return <PageLoader variant="screen" label="Opening the course builder" />;
}
