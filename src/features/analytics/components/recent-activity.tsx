"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ArrowUpRight, BookOpen, Clock3, CreditCard, FileText, Sparkles, UserPlus, UserRound } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { DashCard, dashboardStyles as styles, TONES } from "@/components/dashboard/dashboard-parts";
import { useEnrollments } from "@/features/enrollments/hooks/use-enrollments";
import { usePayments } from "@/features/payments/hooks/use-payments";
import { useUsers } from "@/features/users/hooks/use-users";
import { formatMoney } from "@/lib/market";

type Kind = "enrolment" | "payment" | "user";
type Entry = { key: string; kind: Kind; title: string; who: string; what?: { label: string; href: string }; detail?: string; at: string; document?: string; open: string };

const KINDS = { enrolment: { tone: TONES.gold, icon: BookOpen }, payment: { tone: TONES.green, icon: CreditCard }, user: { tone: TONES.amber, icon: UserPlus } };
const TABS: { value: Kind | "all"; label: string; icon?: typeof BookOpen }[] = [
    { value: "all", label: "All" },
    { value: "enrolment", label: "Enrolments", icon: UserRound },
    { value: "payment", label: "Payments", icon: FileText },
    { value: "user", label: "New users", icon: UserPlus },
];
const PAYMENT_TITLES: Record<string, string> = { COMPLETED: "Payment received", PENDING: "Payment started", FAILED: "Payment failed", REFUNDED: "Payment refunded", CANCELLED: "Payment failed" };
const fullName = (first?: string | null, last?: string | null, email?: string | null) => [first, last].filter(Boolean).join(" ") || email || "Learner";
const count = (total: number, one: string) => `${total} ${one}${total === 1 ? "" : "s"}`;

/** The newest enrolments, payments and sign-ups in one list. */
export function RecentActivity() {
    const [tab, setTab] = useState<Kind | "all">("all");
    const enrolments = useEnrollments({ enabled: true, filters: { limit: 20 } });
    const payments = usePayments({ filters: { limit: 20 } });
    const users = useUsers({ filters: { limit: 20 } });
    const entries = useMemo(() => {
        const list: Entry[] = [];
        for (const row of (enrolments.data?.data ?? []) as unknown as { enrollmentId: string; courseId: string; enrolledAt: string; userInfo?: { firstName?: string; lastName?: string; email?: string }; courseInfo?: { title?: string } }[])
            list.push({ key: `e${row.enrollmentId}`, kind: "enrolment", title: "Enrolled in", who: fullName(row.userInfo?.firstName, row.userInfo?.lastName, row.userInfo?.email), what: row.courseInfo?.title ? { label: row.courseInfo.title, href: `/admin/courses/${row.courseId}` } : undefined, at: row.enrolledAt, open: "/admin/enrollments" });
        for (const row of (payments.data?.data ?? []) as unknown as { paymentId: string; status: string; amount: string; currency: string; createdAt: string; courseId?: string | null; courseTitle?: string | null; planName?: string | null; userFirstName?: string; userLastName?: string; userEmail?: string }[])
            list.push({ key: `p${row.paymentId}`, kind: "payment", title: PAYMENT_TITLES[row.status] ?? "Payment", who: fullName(row.userFirstName, row.userLastName, row.userEmail), what: row.planName ? { label: row.planName, href: "/admin/plans" } : row.courseTitle ? { label: row.courseTitle, href: row.courseId ? `/admin/courses/${row.courseId}` : "/admin/payments" } : undefined, detail: formatMoney(row.amount, row.currency), at: row.createdAt, document: row.status === "COMPLETED" ? `/admin/payments/${row.paymentId}/invoice` : undefined, open: "/admin/payments" });
        for (const row of (users.data?.data ?? []) as unknown as { id?: string; userId?: string; firstName?: string; lastName?: string; email: string; createdAt: string }[])
            list.push({ key: `u${row.id ?? row.userId ?? row.email}`, kind: "user", title: "Joined Phantom King", who: fullName(row.firstName, row.lastName, row.email), at: row.createdAt, open: "/admin/users" });
        return list.filter((item) => item.at).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    }, [enrolments.data, payments.data, users.data]);
    const week = entries.filter((item) => Date.now() - Date.parse(item.at) < 7 * 864e5);
    const of = (kind: Kind) => week.filter((item) => item.kind === kind).length;
    const shown = entries.filter((item) => tab === "all" || item.kind === tab).slice(0, 3);
    const loading = enrolments.isLoading || payments.isLoading || users.isLoading;

    return (
        <DashCard id="recent-activity" title="Recent activity" note={<><Sparkles className="mr-1 inline h-3.5 w-3.5 text-[var(--sh-gold)]" aria-hidden="true" /><b>Last 7 days:</b> {count(of("enrolment"), "enrolment")}, {count(of("payment"), "payment")}, {count(of("user"), "new user")}</>}>
            <div role="tablist" aria-label="Activity" className={styles.tabs}>
                {TABS.map(({ value, label, icon: Icon }) => <button key={value} type="button" role="tab" aria-selected={tab === value} aria-controls="activity-feed" onClick={() => setTab(value)}>{Icon ? <Icon aria-hidden="true" /> : null}{label}</button>)}
            </div>
            <div id="activity-feed" role="tabpanel">
                {loading ? <div className="space-y-4 p-4">{[0, 1, 2].map((row) => <Skeleton key={row} className="h-16 w-full" />)}</div> : shown.length === 0 ? <p className={styles.empty}>Nothing here yet.</p> : (
                    <ul className={styles.feed}>
                        {shown.map((item) => {
                            const { tone, icon: Icon } = KINDS[item.kind];
                            return (
                                <li key={item.key}>
                                    <span className={styles.face} aria-hidden="true" style={{ "--tone": tone } as CSSProperties}>{item.who.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}<i><Icon /></i></span>
                                    <div className="min-w-0">
                                        <strong>{item.title}{Date.now() - Date.parse(item.at) < 864e5 ? <span className="text-[11.5px] font-medium text-[var(--sh-gold)]">New</span> : null}</strong>
                                        <p>{item.who}{item.what ? <> → <Link href={item.what.href}>{item.what.label}</Link></> : null}</p>
                                        {item.detail ? <p className="mt-1.5 pl-2 text-[var(--sh-quiet)]">Amount: {item.detail}</p> : null}
                                        <div className={styles.meta}>
                                            <span><Clock3 aria-hidden="true" />{formatDistanceToNow(new Date(item.at), { addSuffix: true })}</span>
                                            <span className={styles.icons}>
                                                {item.document ? <Link href={item.document} aria-label={`Invoice for ${item.who}`} title="Invoice"><FileText aria-hidden="true" /></Link> : null}
                                                <Link href={item.open} aria-label={`Open ${item.kind === "enrolment" ? "enrollments" : item.kind === "payment" ? "payments" : "users"}`} title="Open"><ArrowUpRight aria-hidden="true" /></Link>
                                            </span>
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </DashCard>
    );
}
