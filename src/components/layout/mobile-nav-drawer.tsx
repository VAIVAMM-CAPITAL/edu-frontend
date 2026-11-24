"use client";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MobileNavItem {
    href: string;
    label: string;
    icon?: ComponentType<{ className?: string }>;
}

/**
 * Hamburger shown at the far left of a header on small screens (left of the
 * logo), opening a menu that slides in from the left. Hidden from `md` up,
 * where the header shows its links inline.
 */
export function MobileNavDrawer({ items, title, footer }: { items: MobileNavItem[]; title: ReactNode; footer?: ReactNode }) {
    const [open, setOpen] = useState(false);
    const [mounted, setMounted] = useState(false);
    const pathname = usePathname();
    useEffect(() => setMounted(true), []);

    // Close after navigating.
    useEffect(() => setOpen(false), [pathname]);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", onKey);
        };
    }, [open]);

    return (<>
      <button type="button" onClick={() => setOpen(true)} className="md:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/60 text-foreground transition-colors hover:bg-muted/60" aria-label="Open menu" aria-expanded={open} aria-controls="mobile-nav-drawer">
        <Menu className="h-5 w-5"/>
      </button>

      {/* Portalled: headers use backdrop-filter, which would trap a fixed drawer inside them. */}
      {mounted && createPortal(<AnimatePresence>
        {open && (<>
            <motion.div key="backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm md:hidden" onClick={() => setOpen(false)} aria-hidden="true"/>
            <motion.aside key="drawer" id="mobile-nav-drawer" role="dialog" aria-modal="true" aria-label="Menu" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ duration: 0.28, ease: "easeOut" }} className="fixed inset-y-0 left-0 z-[70] flex w-[min(20rem,85vw)] flex-col border-r border-border bg-background shadow-2xl md:hidden">
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-4">
                <div className="min-w-0 font-bold tracking-tight">{title}</div>
                <button type="button" onClick={() => setOpen(false)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-muted/60" aria-label="Close menu">
                  <X className="h-5 w-5"/>
                </button>
              </div>
              <nav className="flex-1 space-y-1 overflow-y-auto p-3">
                {items.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (<Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-3 rounded-xl px-4 py-3 text-base font-medium transition-colors", active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground")}>
                      {Icon && <Icon className="h-5 w-5 shrink-0"/>}
                      <span>{item.label}</span>
                    </Link>);
            })}
              </nav>
              {footer && <div className="border-t border-border p-3">{footer}</div>}
            </motion.aside>
          </>)}
      </AnimatePresence>, document.body)}
    </>);
}
