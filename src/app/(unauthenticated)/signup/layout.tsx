import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
    title: "Sign Up",
    description: "Create your Phantom King account. Start learning Forex, Gold and Crypto with structured modules and progress tracking.",
    path: "/signup",
});

export default function SignupLayout({ children, }: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
