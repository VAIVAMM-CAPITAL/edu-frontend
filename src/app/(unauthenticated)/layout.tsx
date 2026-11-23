import type { Metadata } from "next";

// Sign-in, password reset and verification pages are utility pages: keep them out of search results.
// A page that should be found (sign up) turns indexing back on in its own layout.
export const metadata: Metadata = {
    robots: {
        index: false,
        follow: false,
    },
    openGraph: {
        siteName: "Phantom King",
        locale: "en_US",
        type: "website",
    },
};

export default function UnauthenticatedLayout({ children, }: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
