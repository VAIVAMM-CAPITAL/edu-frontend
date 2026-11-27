import type { Metadata } from "next";
import { MarketNewsPage } from "@/features/news/components/MarketNewsPage";
import { SITE_URL } from "@/config/site";

const description = "The three latest forex and macro stories from leading market publishers, refreshed through the day.";

export const metadata: Metadata = {
  title: "Market news",
  description,
  alternates: { canonical: `${SITE_URL}/news` },
  openGraph: { title: "Market news | Phantom King", description, type: "website", url: `${SITE_URL}/news` },
  twitter: { card: "summary_large_image", title: "Market news | Phantom King", description },
};

export default function NewsRoutePage() {
  return <MarketNewsPage />;
}
