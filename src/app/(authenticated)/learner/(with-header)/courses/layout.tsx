import type { Metadata } from "next";
import { PropsWithChildren } from "react";

// The signed-in course browser. The public catalogue that search engines should index is /courses.
export const metadata: Metadata = {
    title: "Browse Courses",
    robots: {
        index: false,
        follow: false,
    },
};

export default function CoursesLayout({ children }: PropsWithChildren) {
    return <>{children}</>;
}
