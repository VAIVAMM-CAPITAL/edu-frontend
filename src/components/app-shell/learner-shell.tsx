"use client";

import type { CSSProperties, FormEvent, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Award, BookOpen, CircleHelp, Compass, CreditCard, Globe, Headphones, House, Plus, Receipt, Search, Settings, ShoppingCart, TrendingUp, UserRound } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { LEARNER_NAV } from "@/config/site-nav";
import { useCart } from "@/features/cart/hooks/use-cart";
import { useMyModules } from "@/features/enrollments/hooks/use-my-modules";
import { LearnerTour } from "@/features/onboarding/learner-tour";
import { LEARNER_TOUR_EVENT } from "@/features/onboarding/learner-tour-state";
import { useAuthStore } from "@/lib/store/auth-store";
import { accountName, AccountMenu } from "./account-menu";
import { activeHref, AppShell, ShellLink, shellStyles as styles, type ShellItem } from "./app-shell";

const ICONS: Record<string, typeof House> = { dashboard: House, learning: BookOpen, browse: Compass, certificates: Award };
const MAIN: ShellItem[] = [
    ...LEARNER_NAV.map((item) => ({ label: item.label, href: item.href, tour: item.tour, icon: ICONS[item.tour] ?? BookOpen })),
    { label: "My payments", href: "/learner/payments", icon: Receipt },
];
const TITLES: [prefix: string, title: string][] = [
    ["/learner/cart", "Cart"], ["/learner/settings", "Settings"], ["/learner/profile", "My profile"], ["/learner/plan-payment", "Plan payment"],
    ["/learner/invoices", "Invoice"], ["/learner/categories", "Browse modules"],
];
const TILES = ["#5f6fd1", "#c39a3b", "#c7553d"];

/** The learner's own navigation. The video page (`watch`) uses its approved roomier variant. */
export function LearnerShell({ watch = false, children }: { watch?: boolean; children: ReactNode }) {
    const pathname = usePathname() ?? "";
    const router = useRouter();
    const user = useAuthStore((state) => state.user);
    const cart = useCart();
    const { modules } = useMyModules();
    const inCart = cart.data?.length ?? 0;
    const active = watch ? "/learner/my-courses" : activeHref(pathname, [...MAIN, { href: "/learner/settings" }, { href: "/learner/cart" }, { href: "/learner/profile" }]);
    const title = MAIN.find((item) => item.href === active)?.label ?? TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? "My learning";
    const search = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const term = String(new FormData(event.currentTarget).get("search") ?? "").trim();
        router.push(`/learner/courses${term ? `?search=${encodeURIComponent(term)}` : ""}`);
    };

    const nav = (
        <>
            {MAIN.map((item) => <ShellLink key={item.href} item={item} active={active === item.href} />)}
            <ShellLink item={{ label: "Cart", href: "/learner/cart", icon: ShoppingCart, badge: inCart }} active={active === "/learner/cart"} />
            <hr className={styles.rule} />
            {watch ? (
                <>
                    <ShellLink item={{ label: "Help center", href: "/contact", icon: Headphones }} active={false} />
                    <ShellLink item={{ label: "Settings", href: "/learner/settings", icon: Settings }} active={false} />
                </>
            ) : (
                <>
                    <p className={styles.teams}><span>My modules</span><Link href="/learner/courses" className={styles.iconOnly} aria-label="Add a module" title="Browse modules"><Plus className="h-4 w-4" aria-hidden="true" /></Link></p>
                    {modules.map((module, index) => (
                        <Link key={module.courseId} href={`/learner/courses/${encodeURIComponent(module.courseId)}/watch`} className={styles.team} title={module.title}>
                            <span className={styles.teamIcon} style={{ "--tile": TILES[index % TILES.length] } as CSSProperties}><TrendingUp aria-hidden="true" /></span><span>{module.title}</span>
                        </Link>
                    ))}
                    {!modules.length ? <Link href="/learner/courses" className={styles.team}><span className={styles.teamIcon}><Compass aria-hidden="true" /></span><span>Choose your first module</span></Link> : null}
                    <div className={styles.foot}>
                        <ShellLink item={{ label: "Settings", href: "/learner/settings", icon: Settings }} active={active === "/learner/settings"} />
                        <ShellLink item={{ label: accountName(user), href: "/learner/profile", icon: UserRound }} active={active === "/learner/profile"} />
                    </div>
                </>
            )}
        </>
    );

    const header = (
        <>
            {!watch ? <p className={styles.title}>{title}</p> : null}
            <form role="search" className={styles.search} onSubmit={search}>
                <Search aria-hidden="true" />
                <input type="search" name="search" aria-label="Search modules" placeholder={watch ? "Search modules, submodules or videos" : "Search modules…"} />
            </form>
            <div className={styles.tools}>
                <span data-tour="cart"><Link href="/learner/cart" className={styles.circle} aria-label={`Cart, ${inCart} ${inCart === 1 ? "item" : "items"}`}><ShoppingCart aria-hidden="true" />{inCart ? <span className={`${styles.badge} absolute -right-1 -top-1`} aria-hidden="true">{inCart}</span> : null}</Link></span>
                {!watch ? <Link href="/learner/courses" className={`${styles.create} ${styles.optional}`} aria-label="Browse modules"><Plus aria-hidden="true" /><span>Add module</span></Link> : null}
                <LearnerTour />
                <AccountMenu showPlan chevron="down" links={[
                    { label: "My learning", href: "/learner/my-courses", icon: BookOpen },
                    { label: "My certificates", href: "/learner/certificates", icon: Award },
                    { label: "My payments", href: "/learner/payments", icon: CreditCard },
                    { label: "Settings", href: "/learner/settings", icon: Settings },
                    { label: "Phantom King website", href: "/", icon: Globe },
                ]}>
                    {user?.role === "LEARNER" && !watch ? <DropdownMenuItem onSelect={() => window.dispatchEvent(new Event(LEARNER_TOUR_EVENT))}><CircleHelp className="mr-2 h-4 w-4" aria-hidden="true" />Quick website tour</DropdownMenuItem> : null}
                </AccountMenu>
            </div>
        </>
    );

    return <AppShell variant={watch ? "watch" : pathname === "/learner/dashboard" ? "learner-dashboard" : "learner"} home="/learner/dashboard" label="Learning" nav={nav} header={header}>{children}</AppShell>;
}
