import Link from "next/link";
import { ChevronDown, MessageCircle } from "lucide-react";
import { MARKETS } from "@/lib/market";

const gatewayCountries = (gateway: string) => MARKETS.filter(market => market.gateway === gateway).map(market => market.name).join(", ");

/** Shared factual purchase guidance; no guessed delivery promises or refund policy. */
export function PurchaseFaq({ compact = false }: { compact?: boolean }) {
    const entries = [
        { id: "access", question: "Is this a subscription or a one-time purchase?", answer: <>Modules and membership plans are one-time purchases with lifetime access to the content included in your purchase. There are no monthly or recurring membership charges. A full module includes all its submodules. Separately priced submodules unlock only their own videos and files. Check what is included before paying.</> },
        { id: "payments", question: "Which currency and payment method will I use?", answer: <>Your account country determines your price list and checkout currency. Visitors can choose a country to preview prices; your country is set when you sign up. Checkout is routed through Razorpay for {gatewayCountries("RAZORPAY")} and Stripe for {gatewayCountries("STRIPE")}. Payment methods offered at checkout depend on the gateway and its availability. A module without a price for your country is not available to buy there.</> },
        { id: "confirmation", question: "When can I watch my purchased videos?", answer: <>Access is granted after the payment is confirmed. Sign in with the same account used for checkout and open My learning. Videos and quizzes follow the module’s learning sequence. If you were charged but access is still pending, check the payment status and <Link href="/contact">contact support</Link> before attempting another purchase.</> },
        { id: "upgrade", question: "Will my previous purchases count towards an upgrade?", answer: <>Eligible completed, non-refunded purchases in the same currency can count towards a higher plan when their modules are included in that plan. Your signed-in upgrade quote shows the full price, eligible credit and remaining balance before payment. The credit is calculated from eligible amounts actually paid, including discounts, and is capped at the destination plan price.</> },
        { id: "devices", question: "Can I learn on my phone or laptop?", answer: <>The learning space works in a browser on mobile and desktop. Video streaming needs an internet connection and the relevant paid access. Fullscreen and picture-in-picture availability depend on your browser and device. Offline video downloads are not offered.</> },
        { id: "files", question: "Does every module include PDFs and certificates?", answer: <>Supporting files vary by module. Check “Inside this module” and its curriculum for the resources listed. Attached files require the relevant paid access. Certificates require completion of the applicable learning and a qualifying module quiz; buying access alone does not issue a certificate.</> },
        { id: "invoice", question: "Where can I find my invoice?", answer: <>After a confirmed payment, open the invoice link on your payment confirmation page. You can view it and print or save it as a PDF. Use the in-app invoice if an email has not arrived.</> },
        { id: "refunds", question: "What are the refund terms?", answer: <>Final refund terms have not yet been published in the current <Link href="/terms-of-service">terms of service</Link>. Confirm the applicable terms with <Link href="/contact">support before purchasing</Link>. This FAQ does not promise a refund period or guarantee.</> },
    ];
    const prefix = compact ? "module-purchase" : "purchase";
    return (
        <section id={`${prefix}-faq`} aria-labelledby={`${prefix}-faq-heading`} className={compact ? "mt-10 border-t border-[var(--fog)] pt-8" : "border-t border-[var(--fog)] bg-[var(--surface-ink)] px-4 py-12 sm:px-6 sm:py-16 lg:px-8"}>
            <div className={compact ? "" : "mx-auto grid max-w-7xl items-start gap-8 lg:grid-cols-[.7fr_1.3fr] lg:gap-16"}>
                <div><p className="text-[10px] uppercase tracking-[.18em] text-[var(--gold-bright)]">Before you choose</p><h2 id={`${prefix}-faq-heading`} className={compact ? "mt-3 font-sans text-xl font-semibold" : "pk-section-title mt-3"}>A few things worth knowing.</h2><Link href="/contact" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--gold-bright)]"><MessageCircle size={16} aria-hidden="true" />Ask our team</Link></div>
                <div className={compact ? "mt-4" : ""}>{entries.map(entry => <details key={entry.id} className="group border-b border-[var(--fog)]"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-sm font-medium text-[var(--text-primary)] [&::-webkit-details-marker]:hidden">{entry.question}<ChevronDown size={16} className="shrink-0 text-[var(--gold-bright)] transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" /></summary><div className="pb-5 pr-4 text-sm leading-relaxed text-[var(--text-secondary)] [&_a]:underline [&_a]:underline-offset-4">{entry.answer}</div></details>)}</div>
            </div>
        </section>
    );
}
