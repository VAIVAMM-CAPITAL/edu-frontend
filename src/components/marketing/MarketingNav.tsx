"use client";

import { useEffect, useState } from "react";
import { CartLink } from "@/components/commerce/cart-link";
import { useAuthStore } from "@/lib/store/auth-store";
import { BrandLogo } from "@/components/brand/brand-logo";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { PRIMARY_NAV, signedInHome } from "@/config/site-nav";
import { parseNavHref, scrollToHash } from "@/lib/site-navigation";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/theme-toggle";
import { MarketSelector } from "@/components/commerce/market-selector";

type MarketingNavProps = {
  /** Landing uses a translucent header; `floating` is the homepage pill. All stay available while scrolling. */
  variant?: "landing" | "static" | "floating";
};

export function MarketingNav({ variant = "static" }: MarketingNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isLanding = variant === "landing";
  const floating = variant === "floating";
  const signedIn = useAuthStore(state => state.isHydrated && !!state.user);
  const role = useAuthStore(state => state.user?.role);
  // Cart is for learners; admins get their console instead.
  const showCart = signedIn && role !== "PLATFORM_ADMIN";
  const home = signedInHome(role);
  // Until the saved sign-in is restored, show neither "Start learning" nor "My learning" (no signed-out flash).
  const authKnown = useAuthStore(state => state.isHydrated);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const navigate = (href: string) => {
    const { path, hash } = parseNavHref(href);

    if (hash && (pathname === "/" || path === "/") && pathname === path) {
      scrollToHash(hash);
      setMenuOpen(false);
      return;
    }

    if (hash) {
      router.push(`${path}${hash}`);
      setMenuOpen(false);
      return;
    }

    router.push(path);
    setMenuOpen(false);
  };

  return (
    <>
      {/* Every page using this nav has <main id="main-content">: the link skips to it on the same page. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-md focus:bg-[var(--gold)] focus:px-3 focus:py-2 focus:text-[var(--ink)]"
      >
        Skip to content
      </a>

      <nav
        className={floating ? "pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 lg:pt-[30px]" : "fixed inset-x-0 top-0 z-50 border-b"}
        style={floating ? { color: "var(--ln-ink)" } : {
          // Solid ink on static pages avoids logo/header seams on Windows (blur + opacity).
          background: "var(--nav-background)",
          borderColor: "var(--nav-border)",
          backdropFilter: isLanding ? "blur(12px)" : undefined,
          WebkitBackdropFilter: isLanding ? "blur(12px)" : undefined,
          color: "var(--text-primary)",
        }}
        aria-label="Primary"
      >
        {/*
          Logo | links | actions. The full link row only appears from 1280px, where it
          fits with room to spare (e2e/header-layout.spec.ts checks every width);
          below that the menu button holds the links.
        */}
        <div className={floating ? "pointer-events-auto mx-auto flex h-16 max-w-[1072px] items-center justify-between gap-3 rounded-full bg-[var(--ln-card)] px-3 shadow-[0_10px_34px_-26px_#4a3818] lg:h-[88px] lg:px-5" : "mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"}>
          {/* Small and mid-size screens: menu button sits left of the logo. */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-10 w-10 rounded-full border-[var(--nav-border)] bg-transparent text-current xl:hidden"
              aria-expanded={menuOpen}
              aria-controls="marketing-nav-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </Button>
            <Link
              href="/"
              className="inline-flex shrink-0 items-center bg-transparent"
              aria-label="Phantom King Global Trading Intelligence, home"
            >
              <BrandLogo collapseOnMobile compactTagline priority className={floating ? "[&_small]:!hidden" : undefined} />
            </Link>
          </div>

          <ul className={floating ? "hidden min-w-0 flex-1 items-center justify-center gap-1.5 xl:flex" : "hidden min-w-0 flex-1 items-center justify-center gap-2 xl:flex"}>
            {PRIMARY_NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href} className="shrink-0">
                  <Button
                    asChild
                    variant="ghost"
                    size="sm"
                    className={`h-10 whitespace-nowrap rounded-full text-[13px] font-medium ${floating ? "px-[9px]" : "px-3 min-[1440px]:px-4"} text-current hover:bg-[var(--nav-surface)] hover:text-current ${active ? "bg-[var(--nav-surface)]" : "opacity-80 hover:opacity-100"}`}
                  >
                    <a
                      href={item.href}
                      title={item.fullLabel}
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(item.href);
                      }}
                      aria-current={active ? "page" : undefined}
                    >
                      {item.label}
                    </a>
                  </Button>
                </li>
              );
            })}
          </ul>

          {/* Cart and theme everywhere; region + CTA on desktop */}
          <div className="flex shrink-0 items-center gap-2">
            {showCart && <CartLink compact className="h-10 rounded-full border-[var(--nav-border)] text-inherit hover:bg-[var(--nav-surface)]" />}
            <ModeToggle className="h-10 w-10 rounded-full text-current hover:bg-[var(--nav-surface)] hover:text-current" />
            <div className="hidden items-center gap-2 lg:flex">
              <MarketSelector tone="dark" />
              {/* On mid-size screens sign-in stays in the hero and the menu, so the links keep their room. */}
              {authKnown && !signedIn && <Button asChild variant="ghost" size="sm" className="hidden h-10 whitespace-nowrap rounded-full px-3 text-current xl:inline-flex"><Link href="/login">Sign in</Link></Button>}
              {authKnown ? (
                <Button asChild size="sm" className={floating ? "h-14 whitespace-nowrap rounded-full bg-[var(--ln-solid)] px-6 text-base font-medium text-[var(--ln-on-solid)] hover:bg-[var(--ln-solid)] hover:opacity-90" : "h-10 whitespace-nowrap rounded-full px-4"}>
                  <Link href={signedIn ? home.href : "/signup"}>{signedIn ? home.label : "Start learning"}</Link>
                </Button>
              ) : (
                <span aria-hidden="true" className="inline-block h-10 w-[8.5rem] rounded-full" />
              )}
            </div>
          </div>
        </div>
      </nav>

      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.button
              type="button"
              className="fixed inset-0 z-[90] bg-black/40 xl:hidden"
              aria-label="Close menu overlay"
              onClick={() => setMenuOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
            <motion.div
              id="marketing-nav-menu"
              className={`fixed inset-x-4 z-[95] ${floating ? "top-[5.25rem] lg:top-32" : "top-[4.5rem]"} max-h-[calc(100svh-6rem)] overflow-y-auto rounded-xl border p-3 shadow-xl sm:right-auto sm:w-[22rem] xl:hidden`}
              style={{ backgroundColor: "var(--surface-ink)", borderColor: "var(--nav-border)", color: "var(--text-primary)" }}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              <ul className="flex flex-col gap-1">
                {PRIMARY_NAV.map((item) => (
                  <li key={item.href}>
                    <Button asChild variant="ghost" className="h-11 w-full justify-start px-3 text-sm text-current hover:bg-[var(--nav-surface)] hover:text-current">
                      <a
                        href={item.href}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(item.href);
                        }}
                      >
                        {item.fullLabel ?? item.label}
                      </a>
                    </Button>
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-3 border-t pt-3" style={{ borderColor: "var(--nav-border)" }}>
                <MarketSelector tone="dark" className="h-10 w-full" />
                {authKnown && !signedIn && <Button asChild variant="outline" className="h-11 w-full border-[var(--nav-border)] bg-transparent text-current"><Link href="/login">Sign in</Link></Button>}
                {authKnown && <Button asChild className="h-11 w-full"><Link href={signedIn ? home.href : "/signup"}>{signedIn ? home.label : "Start learning"}</Link></Button>}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
