"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { SITE_URL, SUPPORT_WHATSAPP } from "@/config/site";

/** Gap kept between the button and the screen edge, and above anything docked at the bottom. */
const EDGE = 16;
const GAP = 12;

/**
 * Internal portals have their own support, and the payment steps stay
 * free of distractions: no help button there.
 */
const HIDDEN_PREFIXES = ["/admin", "/instructor", "/corporate", "/learner/plan-payment", "/learner/checkout", "/learner/cart", "/learner/payment"];

export function isWhatsAppHelpHidden(pathname: string) {
    return HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Visible elements matching the selector. */
const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].filter((element) => element.offsetHeight > 0 && element.getClientRects().length > 0);

/**
 * Lays out the bottom-right stack and returns the button's bottom offset.
 * - Bars fixed to the bottom (`data-bottom-dock`, e.g. the mobile "Buy module"
 *   bar) set `--pk-bottom-dock`, which lifts the plan suggestion above them.
 * - The button then sits above the suggestion card or pill (`data-plan-promotion`).
 * Uses layout size, not on-screen position, so slide animations do not make it jump.
 */
function layoutStack(): { bottom: number; card: HTMLElement | null } {
    const dock = Math.max(0, ...visible("[data-bottom-dock]").map((element) => element.offsetHeight));
    document.documentElement.style.setProperty("--pk-bottom-dock", `${dock}px`);
    let bottom = dock ? dock + GAP : EDGE;
    let card: HTMLElement | null = null;
    for (const element of visible("[data-plan-promotion]")) {
        const offset = Number.parseFloat(window.getComputedStyle(element).bottom) || 0;
        bottom = Math.max(bottom, offset + element.offsetHeight + GAP);
        card = element;
    }
    return { bottom, card };
}

function WhatsAppGlyph() {
    return (
        <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true" focusable="false">
            <path fill="currentColor" d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.9 2.1 7L3.2 29l6.4-1.8c2 1.1 4.2 1.6 6.4 1.6 7.2 0 13-5.7 13-12.8C29 8.7 23.2 3 16 3Zm0 23.4c-2 0-3.9-.5-5.6-1.5l-.4-.2-3.8 1 1-3.6-.3-.4a10.4 10.4 0 0 1-1.6-5.7C5.3 10 10.1 5.3 16 5.3S26.7 10 26.7 15.8 21.9 26.4 16 26.4Zm5.9-7.9c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6.3-.5c.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.1 1.1-1.1 2.7s1.2 3.2 1.3 3.4c.2.2 2.3 3.5 5.6 4.9.8.3 1.4.5 1.9.7.8.2 1.5.2 2.1.1.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.3.2-1.5-.1-.1-.3-.2-.6-.3Z" />
        </svg>
    );
}

/** Floating "chat with us on WhatsApp" button, bottom right, above the plan suggestion. */
export function WhatsAppHelpButton() {
    const pathname = usePathname() ?? "";
    const [origin, setOrigin] = useState(SITE_URL);
    useEffect(() => setOrigin(window.location.origin), []);
    const hidden = isWhatsAppHelpHidden(pathname);
    const [bottom, setBottom] = useState(EDGE);

    // Runs on every page (even where the button is hidden) so the suggestion is always lifted correctly.
    useEffect(() => {
        let timer = 0;
        // While the same card is showing, keep its tallest slide's height so the button does not bob between slides.
        let lastCard: HTMLElement | null = null;
        let lastBottom = EDGE;
        const sizes = new ResizeObserver(() => update());
        function update() {
            // A short timer, not an animation frame: frames pause in background tabs.
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                const { bottom: next, card } = layoutStack();
                lastBottom = card && card === lastCard ? Math.max(next, lastBottom) : next;
                lastCard = card;
                setBottom(lastBottom);
                sizes.disconnect();
                visible("[data-plan-promotion], [data-bottom-dock]").forEach((element) => sizes.observe(element));
            }, 30);
        }
        update();
        // The suggestion card appears, docks into a pill and leaves on its own timers.
        const mutations = new MutationObserver(update);
        mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state", "class"] });
        window.addEventListener("resize", update);
        return () => {
            window.clearTimeout(timer);
            sizes.disconnect();
            mutations.disconnect();
            window.removeEventListener("resize", update);
            document.documentElement.style.removeProperty("--pk-bottom-dock");
        };
    }, [pathname]);

    if (hidden || !SUPPORT_WHATSAPP) return null;

    // SITE_URL on the server and first render (hydration matches), then the address actually open in the browser.
    const href = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`Hi Phantom King, I need some help.\n(Page: ${origin}${pathname})`)}`;

    return (
        <div role="region" aria-label="Help on WhatsApp" className="fixed right-4 z-40 transition-[bottom] duration-300 ease-out motion-reduce:transition-none print:hidden" style={{ bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))` }} data-testid="whatsapp-help">
            <InfoTooltip content="Questions about plans, payments or your access? Chat with our team on WhatsApp." side="left">
                <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Chat with Phantom King on WhatsApp (opens WhatsApp)"
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_28px_-10px_rgba(18,140,126,0.75)] transition-transform hover:-translate-y-0.5 hover:bg-[#1fbe5a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#128C7E] motion-reduce:transition-none"
                >
                    <WhatsAppGlyph />
                </a>
            </InfoTooltip>
        </div>
    );
}
