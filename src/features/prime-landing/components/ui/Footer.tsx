"use client";

import { SocialLinks } from "@/components/marketing/SocialLinks";
import { BrandLogo } from "@/components/brand/brand-logo";
import Link from "next/link";
import { RISK_DISCLAIMER } from "@/config/phantom-content";
import { Button } from "@/components/ui/button";
import { Eyebrow } from "@/features/prime-landing/components/ui/Eyebrow";

type FooterLink = { label: string; href: string };

export const FOOTER_LINKS: Record<string, FooterLink[]> = {
  Academy: [
    { label: "Browse modules", href: "/courses" },
    { label: "How learning works", href: "/#chapter-how" },
    { label: "Membership", href: "/#chapter-plans" },
    { label: "Purchase FAQs", href: "/#purchase-faq" },
    { label: "Learning space", href: "/login" },
  ],
  Company: [
    { label: "About Phantom King", href: "/about" },
    { label: "Blog", href: "/blogs" },
    { label: "Contact & Support", href: "/contact" },
  ],
  Legal: [
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms of Service", href: "/terms-of-service" },
    { label: "Risk Disclosure", href: "/risk-disclosure" },
  ],
};

export function Footer() {
  return (
    <footer className="relative border-t border-[var(--fog)] bg-[var(--surface-ink)] py-4 text-[var(--text-primary)]">
      <div className="mx-auto grid max-w-7xl grid-cols-1 px-4 sm:px-4 lg:px-4 gap-4 md:grid-cols-2 xl:grid-cols-[1.75fr_1.5fr_1.75fr] md:gap-4">
        <div>
          <BrandLogo size="lg" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
            Master the Markets. Rule Your Future.
          </p>
          <div className="mt-3"><SocialLinks /></div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 self-start">
          {Object.entries(FOOTER_LINKS).map(([header, items]) => (
            <div key={header}>
              <Eyebrow className="!text-[10px] !tracking-[0.18em]">{header}</Eyebrow>
              <ul className="mt-3 space-y-1">
                {items.map((item) => (
                  <li key={item.label}>
                    <Link
                      href={item.href}
                      className="inline-flex min-h-9 items-center text-xs leading-relaxed text-[var(--text-secondary)] transition-colors hover:text-[var(--gold-bright)] sm:text-[13px]"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="md:col-span-2 xl:col-span-1">
          <Eyebrow className="!text-xs">Questions before you join?</Eyebrow>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">
            Our team can help you choose a plan or module and answer questions about payments and access.
          </p>
          <Button asChild variant="outline" className="mt-4 rounded-full border-[var(--fog)] bg-transparent text-[var(--text-primary)]">
            <Link href="/contact">Contact &amp; Support</Link>
          </Button>
        </div>
      </div>

      <p
        className="mx-auto mt-4 max-w-7xl px-4 text-xs leading-relaxed sm:px-4 lg:px-4"
        style={{ color: "var(--text-secondary)" }}
      >
        <strong className="font-semibold">Risk disclosure.</strong> {RISK_DISCLAIMER}
      </p>

      <div
        className="mx-auto mt-4 flex max-w-7xl flex-col items-center justify-between gap-4 border-t border-[var(--fog)] px-4 pt-4 sm:px-4 lg:px-4 text-xs sm:text-sm md:flex-row"
        style={{ color: "var(--text-secondary)" }}
      >
        <span>© 2026 PHANTOM KING — Global Trading Intelligence. All Rights Reserved.</span>
      </div>
    </footer>
  );
}
