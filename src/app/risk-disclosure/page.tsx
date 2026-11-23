import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/features/legal/components/LegalPage";
import { RISK_SECTIONS } from "@/features/legal/content";

const description = "Important risk information for financial-market education and hypothetical research scenarios.";

export const metadata: Metadata = pageMetadata({ title: "Risk Disclosure", description, path: "/risk-disclosure" });

export default function RiskDisclosurePage() {
  return <LegalPage eyebrow="Legal" title="Risk Disclosure Statement" description={description} sections={RISK_SECTIONS} />;
}
