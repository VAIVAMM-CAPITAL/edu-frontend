import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { ContactPage } from "@/features/contact/components/ContactPage";

export const metadata: Metadata = pageMetadata({
  title: "Contact & Support",
  description: "Find information about Phantom King support, complaints and corrections.",
  path: "/contact",
});

export default function ContactRoutePage() {
  return <ContactPage />;
}
