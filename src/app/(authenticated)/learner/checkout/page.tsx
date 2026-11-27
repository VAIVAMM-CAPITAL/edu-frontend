import { redirect } from "next/navigation";

/** Retire the alternate checkout form; module purchases use the shared cart review. */
export default async function LegacyCheckoutPage({ searchParams }: {
    searchParams: Promise<{ courseId?: string | string[] }>;
}) {
    const { courseId } = await searchParams;
    const id = typeof courseId === "string" && /^[a-zA-Z0-9-]+$/.test(courseId) ? courseId : null;
    redirect(id ? `/learner/courses/${encodeURIComponent(id)}` : "/learner/cart");
}
