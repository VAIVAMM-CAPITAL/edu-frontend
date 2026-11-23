import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { AboutPage } from "@/features/about/components/AboutPage";

export const metadata: Metadata = pageMetadata({
  title: "About Phantom King",
  description:
    "Phantom King is an international financial markets education, research and trading technology platform. Learn about our mission, principles and editorial standards.",
  path: "/about",
});

export default function AboutRoutePage() {
  return <AboutPage />;
}
