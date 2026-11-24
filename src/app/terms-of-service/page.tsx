import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/features/legal/components/LegalPage";
import { TERMS_SECTIONS } from "@/features/legal/content";

const description = "The current status of Phantom King terms of service and what the platform is for.";

export const metadata: Metadata = pageMetadata({ title: "Terms of Service", description, path: "/terms-of-service" });

export default function TermsOfServicePage() {
  return <LegalPage eyebrow="Legal" title="Terms of Service" description={description} sections={TERMS_SECTIONS} />;
}
