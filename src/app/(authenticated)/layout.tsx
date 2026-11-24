import type { Metadata } from "next";
import type { PropsWithChildren } from "react";

// Everything here sits behind sign-in (dashboards, cart, checkout, admin): keep it out of search results.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthenticatedLayout({ children }: PropsWithChildren) {
  return <>{children}</>;
}
