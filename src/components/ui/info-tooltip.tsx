"use client";

import * as Popover from "@radix-ui/react-popover";
import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The Phantom King tooltip, used everywhere a tooltip is needed: a white
 * speech bubble with rounded corners and a pointer towards what it explains,
 * the message, and an optional action link at the bottom right.
 *
 * It opens on hover and on keyboard focus, and on tap for touch screens. The
 * bubble stays open while the pointer is over it, so its action can be clicked.
 *
 * Given `children` (for example a button), the tooltip attaches to that
 * element itself: hovering or focusing it opens the bubble, and its clicks
 * keep working as normal. With `autoOpenInView` the bubble also opens by
 * itself while the element is on screen and follows it as the page scrolls;
 * Escape or a click elsewhere puts it away until the element scrolls back in.
 */
export interface InfoTooltipAction {
    label: string;
    href?: string;
    onClick?: () => void;
}

interface InfoTooltipProps {
    /** The message. Keep it to one or two sentences. */
    content: ReactNode;
    action?: InfoTooltipAction;
    /** What the tooltip explains, e.g. a button. Defaults to a round "?" button. */
    children?: ReactNode;
    /** Open by itself while `children` is on screen, following it as it scrolls. */
    autoOpenInView?: boolean;
    /**
     * Extra condition for the automatic opening, e.g. "the pointer is over this
     * part of the page". Defaults to true. Hover and focus on `children` always work.
     */
    autoOpenActive?: boolean;
    /** Accessible name for the default "?" button. */
    label?: string;
    side?: "top" | "right" | "bottom" | "left";
    align?: "start" | "center" | "end";
    className?: string;
    /** Classes for the wrapper around `children`, e.g. "h-full w-full" for a target that fills its box. */
    anchorClassName?: string;
}

const OPEN_DELAY = 120;
/** Height kept clear for the fixed site header (h-16, sm:h-20) plus a little air. */
const HEADER_SPACE = 88;
const CLOSE_DELAY = 160;

export function InfoTooltip({ content, action, children, autoOpenInView = false, autoOpenActive = true, label = "More information", side = "right", align = "center", className, anchorClassName }: InfoTooltipProps) {
    const [hoverOpen, setOpen] = useState(false);
    const [inView, setInView] = useState(false);
    const [dismissed, setDismissed] = useState(false);
    const anchorRef = useRef<HTMLSpanElement>(null);
    const auto = autoOpenInView && !!children;
    const open = hoverOpen || (auto && autoOpenActive && inView && !dismissed);
    const timer = useRef<number | null>(null);
    const clear = () => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
    };
    const later = (next: boolean) => {
        clear();
        timer.current = window.setTimeout(() => setOpen(next), next ? OPEN_DELAY : CLOSE_DELAY);
    };
    useEffect(() => clear, []);

    // Open while the element is (mostly) on screen; scrolling it away and back
    // brings the bubble back even after it was put away.
    useEffect(() => {
        const element = anchorRef.current;
        if (!auto || !element || typeof IntersectionObserver === "undefined") return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                const visible = entry.isIntersecting && entry.intersectionRatio >= 0.6;
                setInView(visible);
                if (!visible) setDismissed(false);
            },
            // The fixed site header covers the top of the screen: an element
            // under it is not "on screen".
            { threshold: [0, 0.6, 1], rootMargin: `-${HEADER_SPACE}px 0px 0px 0px` },
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, [auto]);

    const onOpenChange = (next: boolean) => {
        setOpen(next);
        // Escape or a click elsewhere: keep an automatic bubble closed until it scrolls back in.
        if (!next && auto && inView) setDismissed(true);
    };

    // Hover is for mouse and pen; a touch tap toggles through onClick instead.
    const hover = {
        onPointerEnter: (event: React.PointerEvent) => {
            if (event.pointerType !== "touch") later(true);
        },
        onPointerLeave: (event: React.PointerEvent) => {
            if (event.pointerType !== "touch") later(false);
        },
    };

    return (
        <Popover.Root open={open} onOpenChange={onOpenChange}>
            {children ? (
                // Anchored, not a trigger: the element's own clicks stay its own.
                <Popover.Anchor asChild>
                    <span ref={anchorRef} {...hover} onFocus={() => later(true)} onBlur={() => later(false)} className={cn("inline-flex max-w-full", anchorClassName)}>
                        {children}
                    </span>
                </Popover.Anchor>
            ) : (
            <Popover.Trigger asChild>
                {(
                    <button
                        type="button"
                        aria-label={label}
                        {...hover}
                        onFocus={() => later(true)}
                        onBlur={() => later(false)}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-transparent p-0 text-[var(--ls-ink-quiet,#625c52)] transition-colors hover:bg-[var(--ls-neutral-tint,#f1ede5)] hover:text-[var(--ls-ink,#302e2a)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ls-accent,#b8923a)]"
                    >
                        <CircleHelp className="h-[18px] w-[18px]" aria-hidden="true" />
                    </button>
                )}
            </Popover.Trigger>
            )}
            <Popover.Portal>
                <Popover.Content
                    side={side}
                    align={align}
                    sideOffset={10}
                    collisionPadding={{ top: HEADER_SPACE, right: 16, bottom: 16, left: 16 }}
                    hideWhenDetached
                    // Text only: a tooltip. With an action inside it is a small dialog, so assistive tech can reach the link or button.
                    role={action ? "dialog" : "tooltip"}
                    aria-label={action ? label : undefined}
                    onOpenAutoFocus={(event) => event.preventDefault()}
                    onCloseAutoFocus={(event) => event.preventDefault()}
                    {...hover}
                    className={cn(
                        "z-40 w-[min(20rem,calc(100vw-2rem))] data-[state=closed]:hidden rounded-2xl bg-white px-5 py-4 text-[15px] leading-snug text-[#1b1a17]",
                        "[filter:drop-shadow(0_10px_24px_rgba(20,20,18,0.16))_drop-shadow(0_1px_2px_rgba(20,20,18,0.12))]",
                        className,
                    )}
                >
                    <div>{content}</div>
                    {action ? (
                        <div className="mt-3 flex justify-end">
                            {action.href ? (
                                <Link href={action.href} onClick={() => setOpen(false)} className="text-[15px] font-medium text-[#2f6fec] hover:underline focus-visible:underline">
                                    {action.label}
                                </Link>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setOpen(false);
                                        action.onClick?.();
                                    }}
                                    className="text-[15px] font-medium text-[#2f6fec] hover:underline focus-visible:underline"
                                >
                                    {action.label}
                                </button>
                            )}
                        </div>
                    ) : null}
                    <Popover.Arrow width={20} height={11} className="fill-white" />
                </Popover.Content>
            </Popover.Portal>
        </Popover.Root>
    );
}
