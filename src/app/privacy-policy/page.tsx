import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/features/legal/components/LegalPage";
import { PRIVACY_SECTIONS } from "@/features/legal/content";

const description = "How the Phantom King learning platform handles your account, learning and payment information.";

export const metadata: Metadata = pageMetadata({ title: "Privacy Policy", description, path: "/privacy-policy" });

export default function PrivacyPolicyPage() {
  return <LegalPage eyebrow="Legal" title="Privacy Policy" description={description} sections={PRIVACY_SECTIONS} />;
}
