"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Bell, BookOpen, CreditCard, Crown, Globe, Layers, LayoutGrid, LogOut, Pen, Plus, Search, Settings, Shield, Tag, UserCog, UserPlus, Users } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCourses } from "@/features/courses/hooks/use-courses";
import { useDebounce } from "@/hooks/use-debounce";
import { useAuthStore } from "@/lib/store/auth-store";
import { AccountMenu, useSignOut } from "./account-menu";
import { activeHref, AppShell, ShellLink, shellStyles as styles, type ShellItem } from "./app-shell";

const MAIN: ShellItem[] = [
    { label: "Dashboard", href: "/admin/dashboard", icon: LayoutGrid },
    { label: "Modules", href: "/admin/courses", icon: BookOpen },
    { label: "Users", href: "/admin/users", icon: Users },
    { label: "Enrollments", href: "/admin/enrollments", icon: UserPlus },
    { label: "Payments", href: "/admin/payments", icon: CreditCard },
    { label: "Plans", href: "/admin/plans", icon: Crown },
    { label: "Coupons", href: "/admin/coupons", icon: Tag },
    { label: "Categories", href: "/admin/categories", icon: Layers },
    { label: "Blog", href: "/admin/blogs", icon: Pen },
    { label: "Moderation", href: "/admin/moderation", icon: Shield },
];
const OTHER: ShellItem[] = [
    { label: "Settings", href: "/admin/settings", icon: Settings },
    { label: "My account", href: "/admin/account", icon: UserCog },
];
const CONTENT_MAIN = MAIN.filter((item) => item.href === "/admin/blogs");
const CONTENT_OTHER = OTHER.filter((item) => item.href === "/admin/account");
export const contentAdminPaths = [...CONTENT_MAIN, ...CONTENT_OTHER].map((item) => item.href);

const TITLES: Record<string, string> = { "/admin/courses": "Modules & catalogue", "/admin/users": "Users & roles", "/admin/blogs": "Blog" };

/** What needs an admin's attention, read from the catalogue: modules waiting for review and modules without a price. */
function useAttention(enabled: boolean) {
    const { data } = useCourses({ enabled, filters: { limit: 50 } });
    return useMemo(() => {
        const rows = data?.data ?? [];
        return {
            reviews: rows.filter((course) => course.reviewStatus === "PENDING_REVIEW"),
            unpriced: rows.filter((course) => course.status === "PUBLISHED" && course.price === null),
        };
    }, [data]);
}

/** Opens any admin page or module by name. */
function AdminSearch({ children, items }: { children: ReactNode; items: ShellItem[] }) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [text, setText] = useState("");
    const term = useDebounce(text.trim(), 250);
    const full = useAuthStore((state) => state.user?.role) === "PLATFORM_ADMIN";
    const modules = useCourses({ enabled: open && full && term.length > 1, filters: { search: term, limit: 6 } });
    const pages = items.filter((item) => item.label.toLowerCase().includes(text.trim().toLowerCase())).slice(0, 7);
    const found = term.length > 1 ? modules.data?.data ?? [] : [];
    const go = (href: string) => { setOpen(false); setText(""); router.push(href); };
    const first = found[0] ? `/admin/courses/${found[0].courseId}` : pages[0]?.href;
    const row = "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none";
    return (
        <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger asChild>{children}</Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className={styles.overlay} />
                <Dialog.Content aria-describedby={undefined} className="fixed left-1/2 top-[12vh] z-[95] w-[min(560px,calc(100vw-32px))] -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl">
                    <Dialog.Title className="sr-only">Search the admin console</Dialog.Title>
                    <form className="flex items-center gap-3 border-b border-border px-4" onSubmit={(event) => { event.preventDefault(); if (first) go(first); }}>
                        <Search className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        <input autoFocus value={text} onChange={(event) => setText(event.target.value)} aria-label="Search pages and modules" placeholder="Search pages and modules…" className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                    </form>
                    <div className="max-h-[50vh] overflow-y-auto p-2">
                        {found.length ? <p className="px-3 pb-1 pt-2 text-xs text-muted-foreground">Modules</p> : null}
                        {found.map((course) => <button key={course.courseId} type="button" className={row} onClick={() => go(`/admin/courses/${course.courseId}`)}><BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">{course.title}</span></button>)}
                        {pages.length ? <p className="px-3 pb-1 pt-2 text-xs text-muted-foreground">Pages</p> : null}
                        {pages.map(({ href, label, icon: Icon }) => <button key={href} type="button" className={row} onClick={() => go(href)}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}</button>)}
                        {!found.length && !pages.length ? <p role="status" className="px-3 py-6 text-center text-sm text-muted-foreground">{modules.isFetching ? "Searching…" : "Nothing found."}</p> : null}
                    </div>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}

export function AdminShell({ children }: { children: ReactNode }) {
    const pathname = usePathname() ?? "";
    const full = useAuthStore((state) => state.user?.role) !== "CONTENT_ADMIN";
    const signOut = useSignOut();
    const { reviews, unpriced } = useAttention(full);
    const main = full ? MAIN : CONTENT_MAIN;
    const other = full ? OTHER : CONTENT_OTHER;
    const all = [...main, ...other];
    const active = activeHref(pathname, all);
    const dashboard = pathname === "/admin/dashboard";
    const title = (active && TITLES[active]) || all.find((item) => item.href === active)?.label || "Admin console";
    const promo = reviews.length
        ? { warn: true, title: `${reviews.length} to review`, text: "Modules are waiting for your decision", action: "Review now", href: "/admin/courses/reviews" }
        : unpriced.length
          ? { warn: true, title: `${unpriced.length} without a price`, text: "Set a price so learners can buy them", action: "Set prices", href: "/admin/courses" }
          : { warn: false, title: "All caught up", text: "No modules waiting. See what learners see", action: "View website", href: "/" };

    const nav = (
        <>
            <p className={styles.group}>Main</p>
            {main.map((item) => <ShellLink key={item.href} item={item.href === "/admin/courses" ? { ...item, badge: reviews.length } : item} active={active === item.href} />)}
            <p className={`${styles.group} ${styles.groupNext}`}>Other</p>
            {other.map((item) => <ShellLink key={item.href} item={item} active={active === item.href} />)}
            <button type="button" className={`${styles.item} ${styles.danger}`} onClick={() => void signOut()} title="Sign Out"><LogOut aria-hidden="true" /><span>Sign Out</span></button>
            {full ? (
                <div className={styles.foot}>
                    <section className={styles.promo} aria-label="Needs attention">
                        <span className={styles.promoIcon} aria-hidden="true">
                            {promo.warn
                                ? <svg viewBox="0 0 60 56" fill="none"><path d="M25.2 5.4 4.1 42.7C1.8 46.800 4.700 52 9.400 52h41.200c4.700 0 7.600-5.200 5.300-9.300L34.800 5.400c-2.300-4.100-7.300-4.100-9.600 0Z" fill="#f2bf35" /><path d="M25.200 5.400 4.100 42.700C1.800 46.800 4.700 52 9.400 52h20.600V2.300c-1.900 0-3.700 1-4.800 3.100Z" fill="#ffd863" /><rect x="26.500" y="17" width="7" height="18" rx="3.500" fill="#24211c" /><circle cx="30" cy="42" r="3.900" fill="#24211c" /></svg>
                                : <svg viewBox="0 0 60 56" fill="none"><path d="M6 14 17 27 30 6l13 21 11-13-5 32H11L6 14Z" fill="#e0b64b" /><path d="M6 14 17 27 30 6v40H11L6 14Z" fill="#f3d487" /><rect x="11" y="46" width="38" height="6" rx="2" fill="#24211c" /></svg>}
                        </span>
                        <h2>{promo.title}</h2>
                        <p>{promo.text}</p>
                        <Link href={promo.href}>{promo.action}</Link>
                    </section>
                </div>
            ) : null}
        </>
    );

    const header = (
        <>
            <p className={styles.title}>{title}</p>
            {dashboard ? <div className={styles.search}><AdminSearch items={all}><button type="button"><Search aria-hidden="true" />Search…</button></AdminSearch></div> : null}
            <div className={styles.tools}>
                {!dashboard ? <AdminSearch items={all}><button type="button" className={styles.circle} aria-label="Search"><Search aria-hidden="true" /></button></AdminSearch> : null}
                {full ? (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button type="button" className={styles.circle} aria-label={`Needs attention: ${reviews.length + unpriced.length}`}><Bell aria-hidden="true" />{reviews.length + unpriced.length ? <span className={styles.dot} aria-hidden="true" /> : null}</button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className={styles.popover}>
                            <DropdownMenuLabel>Needs attention</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {reviews.slice(0, 5).map((course) => <DropdownMenuItem key={course.courseId} asChild><Link href={`/admin/courses/reviews/${course.courseId}`}><span className="min-w-0"><span className="block truncate font-medium">{course.title}</span><span className="block text-xs text-muted-foreground">Waiting for review</span></span></Link></DropdownMenuItem>)}
                            {unpriced.slice(0, 5).map((course) => <DropdownMenuItem key={course.courseId} asChild><Link href={`/admin/courses/${course.courseId}?tab=pricing`}><span className="min-w-0"><span className="block truncate font-medium">{course.title}</span><span className="block text-xs text-muted-foreground">No price set for India</span></span></Link></DropdownMenuItem>)}
                            {!reviews.length && !unpriced.length ? <p className="px-2 py-4 text-center text-sm text-muted-foreground">You are all caught up.</p> : null}
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : null}
                {dashboard && full ? (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild><button type="button" className={styles.create} aria-label="Quick create"><Plus aria-hidden="true" /><span>Quick Create</span></button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild><Link href="/admin/courses/new"><BookOpen className="mr-2 h-4 w-4" aria-hidden="true" />Module</Link></DropdownMenuItem>
                            <DropdownMenuItem asChild><Link href="/admin/blogs/new"><Pen className="mr-2 h-4 w-4" aria-hidden="true" />Blog post</Link></DropdownMenuItem>
                            <DropdownMenuItem asChild><Link href="/admin/coupons"><Tag className="mr-2 h-4 w-4" aria-hidden="true" />Coupon</Link></DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : null}
                <AccountMenu links={[{ label: "My account", href: "/admin/account", icon: UserCog }, { label: "View website", href: "/", icon: Globe }]} />
            </div>
        </>
    );

    return <AppShell variant={dashboard ? "admin-dashboard" : "admin"} home="/" label="Admin" nav={nav} header={header}>{children}</AppShell>;
}
