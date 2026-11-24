import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "Login",
    description: "Sign in to your Phantom King account. Access your modules and learning progress.",
    robots: {
        index: false,
        follow: false,
    },
};

export default function LoginLayout({ children, }: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
