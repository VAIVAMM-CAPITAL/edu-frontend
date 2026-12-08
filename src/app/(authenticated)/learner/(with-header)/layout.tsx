"use client";
import { PropsWithChildren } from "react";
import { usePathname } from "next/navigation";
import { LearnerShell } from "@/components/app-shell/learner-shell";

export default function LearnerLayout({ children }: PropsWithChildren) {
    const pathname = usePathname() ?? "";
    // The module page has its own full-page layout (dark curriculum rail).
    if (/^\/learner\/courses\/[^/]+$/.test(pathname)) return children;
    return <LearnerShell watch={/^\/learner\/courses\/[^/]+\/watch$/.test(pathname)}>{children}</LearnerShell>;
}
