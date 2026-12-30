"use client";
import { PropsWithChildren } from "react";
import { usePathname } from "next/navigation";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { LearnerNavbar } from "@/components/layout/learner-navbar";
import { LiveClassAnnouncement } from "@/features/live-classes/learner-live-schedule";
import { Footer } from "@/features/prime-landing/components/ui/Footer";
import "@/features/prime-landing/PrimeLandingStyles.module.css";

export default function MyCoursesLayout({ children }: PropsWithChildren) {
    const pathname = usePathname();
    return (
        <DashboardLayout
            showSidebar={false}
            customNavbar={<LearnerNavbar />}
            showFooter={pathname === "/learner/dashboard" || /^\/learner\/courses\/[^/]+$/.test(pathname)}
            customFooter={<div className="primeLanding"><Footer /></div>}
        >
            <LiveClassAnnouncement />
            {children}
        </DashboardLayout>
    );
}
