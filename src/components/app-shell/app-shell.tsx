"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Menu, PanelLeft, X, type LucideIcon } from "lucide-react";
import { BrandLogo, BrandMark } from "@/components/brand/brand-logo";
import { cn } from "@/lib/utils";
import styles from "./app-shell.module.css";

export type ShellItem = { label: string; href: string; icon: LucideIcon; badge?: number; tour?: string };
export { styles as shellStyles };

/** Open on its own address and on everything below it, unless a longer entry matches better. */
export function activeHref(pathname: string, items: { href: string }[]): string | undefined {
    return items.map((item) => item.href).filter((href) => pathname === href || pathname.startsWith(`${href}/`)).sort((a, b) => b.length - a.length)[0];
}

export function ShellLink({ item, active }: { item: ShellItem; active: boolean }) {
    const Icon = item.icon;
    return (
        <Link href={item.href} title={item.label} data-tour={item.tour} aria-current={active ? "page" : undefined} className={styles.item}>
            <Icon aria-hidden="true" />
            <span>{item.label}</span>
            {item.badge ? <span className={styles.badge} aria-label={`${item.badge} waiting`}>{item.badge}</span> : null}
        </Link>
    );
}

/**
 * Sidebar, sticky header and content. `variant` picks the approved layout: the admin
 * console, its dashboard, the learner area or the video page.
 */
export function AppShell({ variant, home, label, nav, header, children }: {
    variant: "admin" | "admin-dashboard" | "learner" | "learner-dashboard" | "watch";
    home: string;
    /** Name of the navigation for assistive technology. */
    label: string;
    nav: ReactNode;
    header: ReactNode;
    children: ReactNode;
}) {
    const pathname = usePathname();
    const [collapsed, setCollapsed] = useState(false);
    const [open, setOpen] = useState(false);
    useEffect(() => setOpen(false), [pathname]);
    const look = cn(variant.startsWith("admin") ? "" : styles.learner, variant === "watch" && styles.watch, (variant.endsWith("dashboard") || variant === "learner") && styles.dash);
    const toggle = { type: "button" as const, onClick: () => setCollapsed((value) => !value), "aria-label": collapsed ? "Expand sidebar" : "Collapse sidebar", "aria-pressed": collapsed };
    return (
        <div className={cn(styles.shell, look, collapsed && styles.collapsed)} data-shell={variant}>
            <div className={styles.side}>
                <div className={styles.brand}>
                    <Link href={home} aria-label="Phantom King, home" className="inline-flex min-w-0 items-center">
                        {collapsed ? <BrandMark className="h-8" /> : <BrandLogo size="sm" compactTagline priority />}
                    </Link>
                    {variant !== "watch" && !collapsed ? <button {...toggle} className={styles.iconOnly}><PanelLeft className="h-[18px] w-[18px]" aria-hidden="true" /></button> : null}
                </div>
                {variant === "watch" || collapsed ? <button {...toggle} className={styles.edge}>{collapsed ? <ChevronRight className="h-4 w-4" aria-hidden="true" /> : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}</button> : null}
                <nav aria-label={label} className={styles.scroll}>{nav}</nav>
            </div>

            <div className={styles.main}>
                <header className={styles.head}>
                    <Dialog.Root open={open} onOpenChange={setOpen}>
                        <Dialog.Trigger asChild>
                            <button type="button" className={styles.menu} data-tour="mobile-menu" aria-label="Open menu"><Menu className="h-5 w-5" aria-hidden="true" /></button>
                        </Dialog.Trigger>
                        <Dialog.Portal>
                            <Dialog.Overlay className={styles.overlay} />
                            <Dialog.Content aria-describedby={undefined} className={cn(styles.shell, look, styles.drawer)} onClick={(event) => { if ((event.target as HTMLElement).closest("a")) setOpen(false); }}>
                                <Dialog.Title className="sr-only">Menu</Dialog.Title>
                                <div className={styles.brand}>
                                    <Link href={home} aria-label="Phantom King, home"><BrandLogo size="sm" compactTagline /></Link>
                                    <Dialog.Close className={styles.iconOnly} aria-label="Close menu"><X className="h-5 w-5" aria-hidden="true" /></Dialog.Close>
                                </div>
                                <nav aria-label={label} className={styles.scroll}>{nav}</nav>
                            </Dialog.Content>
                        </Dialog.Portal>
                    </Dialog.Root>
                    {header}
                </header>
                <main id="main-content" className="min-w-0 overflow-x-clip">{children}</main>
            </div>
        </div>
    );
}
