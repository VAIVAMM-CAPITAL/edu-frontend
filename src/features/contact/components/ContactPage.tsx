"use client";

import { LifeBuoy, Mail, ShieldAlert } from "lucide-react";
import { MarketingPageShell } from "@/components/marketing/MarketingPageShell";
import { PageHeader } from "@/components/marketing/motion/PageHeader";
import { Reveal } from "@/components/marketing/motion/Reveal";
import { AnimatedCtaRow } from "@/components/marketing/motion/AnimatedCtaRow";
import { SectionHeading, cardClass } from "@/components/marketing/section";
import { SocialLinks } from "@/components/marketing/SocialLinks";
import { CONTACT_EMAIL } from "@/config/company";

const TOPICS = [
  {
    icon: LifeBuoy,
    title: "Learning support",
    body: "Help with your account, module access, payments and lesson playback.",
  },
  {
    icon: Mail,
    title: "General enquiries",
    body: "Questions about the academy, membership tiers and upcoming modules.",
  },
  {
    icon: ShieldAlert,
    title: "Complaints and corrections",
    body: "Tell us if something is wrong or unclear. We correct errors transparently.",
  },
];

export function ContactPage() {
  return (
    <MarketingPageShell>
      <main id="main" tabIndex={-1} className="relative pt-28 pb-20 md:pt-36 lg:pt-44">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <PageHeader
            eyebrow="Contact & Support"
            title={
              <>
                Talk to{" "}
                <em className="italic text-[var(--gold-dark)]">Phantom King</em>
              </>
            }
            description="Support for learners, general enquiries, and a clear route for complaints and corrections."
          />

          <Reveal as="section" className="mt-16">
            <SectionHeading eyebrow="How we can help" title="Reach the right team" />
            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
              {TOPICS.map((topic) => (
                <div key={topic.title} className={cardClass}>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--gold)]/10 text-[var(--gold-bright)]">
                    <topic.icon className="h-5 w-5" />
                  </span>
                  <h3
                    className="mt-5 text-base font-semibold tracking-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {topic.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                    {topic.body}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal as="section" className="mt-16">
            <div className={cardClass}>
              <h2 className="text-xl font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>
                Contact our team
              </h2>
              <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                Email is our support channel. Open a draft with your question and we will route your
                message to the right team.
              </p>
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Phantom King support enquiry")}&body=${encodeURIComponent("Hello Phantom King team,\n\nI need help with:\n\n")}`}
                className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[var(--gold)] px-6 py-3 text-sm font-semibold text-[#171914] transition-colors hover:bg-[var(--gold-bright)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold-bright)]"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Contact us
              </a>
              <p className="mt-3 text-xs" style={{ color: "var(--text-secondary)" }}>
                Opens your email app with a draft. Review your message before sending.
              </p>
              <div className="mt-4"><SocialLinks /></div>
            </div>
          </Reveal>

          <AnimatedCtaRow
            ctas={[
              { label: "Start learning", href: "/signup", variant: "gold" },
              { label: "About Phantom King", href: "/about", variant: "ghost" },
              { label: "Explore the academy", href: "/#chapter-courses", variant: "ghost" },
            ]}
          />
        </div>
      </main>
    </MarketingPageShell>
  );
}
