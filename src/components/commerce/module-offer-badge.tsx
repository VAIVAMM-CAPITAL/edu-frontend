import { Ticket } from "lucide-react";
import { formatMoney, type MarketPrice } from "@/lib/market";

type Offer = NonNullable<MarketPrice["offer"]>;

/**
 * An advertised coupon on a module: what it saves and the code. Buying the
 * module from its page carries the code to the cart, where it is applied.
 */
export function ModuleOfferBadge({ offer }: { offer: Offer }) {
    const ends = new Date(offer.endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const label = `Save ${formatMoney(offer.discountAmount, offer.currency)} with code ${offer.couponCode}, applied at checkout. Offer ends ${ends}.`;
    return (
        <span
            title={label}
            aria-label={label}
            data-testid="module-offer-badge"
            className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-xl border border-dashed border-[#d9b45a] bg-[#fff7e6] px-2 py-0.5 text-[11px] font-semibold text-[#5c4614] dark:bg-[#3a2f14] dark:text-[#f2dca5]"
        >
            <Ticket className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">
                Save {formatMoney(offer.discountAmount, offer.currency)} · <span className="font-mono">{offer.couponCode}</span>
            </span>
        </span>
    );
}
