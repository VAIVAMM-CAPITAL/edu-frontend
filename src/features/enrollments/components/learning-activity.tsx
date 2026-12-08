"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ArrowUpRight, BookOpen, Check, Clock3, CreditCard, FileText, PlayCircle, Sparkles } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { DashCard, dashboardStyles as styles, TONES } from "@/components/dashboard/dashboard-parts";
import { paymentItemLabel, useMyPayments } from "@/features/plans/plans.api";
import { formatMoney } from "@/lib/market";
import type { MyModule } from "../hooks/use-my-modules";

type Kind = "lesson" | "module" | "payment";
type Entry = { key: string; kind: Kind; title: string; what: string; href: string; detail?: string; at: string; document?: string };
const KINDS = { lesson: { tone: TONES.green, icon: Check }, module: { tone: TONES.gold, icon: BookOpen }, payment: { tone: TONES.amber, icon: CreditCard } };
const TABS: { value: Kind | "all"; label: string; icon?: typeof BookOpen }[] = [
    { value: "all", label: "All" }, { value: "lesson", label: "Lessons", icon: PlayCircle }, { value: "module", label: "Modules", icon: BookOpen }, { value: "payment", label: "Payments", icon: FileText },
];

/** The learner's own latest lessons, modules and purchases. */
export function LearningActivity({ modules, loading }: { modules: MyModule[]; loading: boolean }) {
    const [tab, setTab] = useState<Kind | "all">("all");
    const payments = useMyPayments();
    const entries: Entry[] = [
        ...modules.flatMap((module) => {
            const titles = new Map((module.progress?.lessons ?? []).map((lesson) => [lesson.lessonId, lesson]));
            return (module.progress?.lessonProgress ?? []).map((row): Entry => ({
                key: `l${row.lessonId}`, kind: "lesson", title: row.completed ? (titles.get(row.lessonId)?.type === "QUIZ" ? "Passed a quiz" : "Finished a lesson") : "Started a lesson",
                what: titles.get(row.lessonId)?.title ?? module.title, detail: module.title, href: `/learner/courses/${module.courseId}/watch?watchId=${row.lessonId}`, at: row.lastAccessed,
            }));
        }),
        ...modules.map((module): Entry => ({ key: `m${module.courseId}`, kind: "module", title: "Module unlocked", what: module.title, href: `/learner/courses/${module.courseId}`, at: module.enrolledAt })),
        ...(payments.data ?? []).map((payment): Entry => ({
            key: `p${payment.paymentId}`, kind: "payment", title: payment.status === "COMPLETED" ? "Payment confirmed" : `Payment ${payment.status.toLowerCase()}`, what: paymentItemLabel(payment), href: "/learner/payments",
            detail: `Amount: ${formatMoney(payment.amount, payment.currency)}`, at: payment.createdAt, document: payment.status === "COMPLETED" ? `/learner/invoices/${payment.paymentId}` : undefined,
        })),
    ].filter((item) => item.at).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const recent = entries.filter((item) => Date.now() - Date.parse(item.at) < 30 * 864e5);
    const count = (kind: Kind, one: string) => { const total = recent.filter((item) => item.kind === kind).length; return `${total} ${one}${total === 1 ? "" : "s"}`; };
    const shown = entries.filter((item) => tab === "all" || item.kind === tab).slice(0, 3);

    return (
        <DashCard id="learning-activity" title="Recent activity" note={<><Sparkles className="mr-1 inline h-3.5 w-3.5 text-[var(--sh-gold)]" aria-hidden="true" /><b>Last 30 days:</b> {count("lesson", "lesson")}, {count("module", "module")}, {count("payment", "payment")}</>}>
            <div role="tablist" aria-label="Activity" className={styles.tabs}>
                {TABS.map(({ value, label, icon: Icon }) => <button key={value} type="button" role="tab" aria-selected={tab === value} aria-controls="learning-feed" onClick={() => setTab(value)}>{Icon ? <Icon aria-hidden="true" /> : null}{label}</button>)}
            </div>
            <div id="learning-feed" role="tabpanel">
                {loading || payments.isLoading ? <div className="space-y-4 p-4">{[0, 1, 2].map((row) => <Skeleton key={row} className="h-16 w-full" />)}</div> : !shown.length ? <p className={styles.empty}>Your lessons and purchases appear here.</p> : (
                    <ul className={styles.feed}>
                        {shown.map((item) => {
                            const { tone, icon: Icon } = KINDS[item.kind];
                            return (
                                <li key={item.key}>
                                    <span className={styles.face} aria-hidden="true" style={{ "--tone": tone } as CSSProperties}>{item.what.split(/\s+/).filter((word) => /^[\p{L}\p{N}]/u.test(word)).slice(0, 2).map((word) => word[0]).join("").toUpperCase()}<i><Icon /></i></span>
                                    <div className="min-w-0">
                                        <strong>{item.title}</strong>
                                        <p><Link href={item.href}>{item.what}</Link></p>
                                        {item.detail ? <p className="text-[var(--sh-quiet)]">{item.detail}</p> : null}
                                        <div className={styles.meta}>
                                            <span><Clock3 aria-hidden="true" />{formatDistanceToNow(new Date(item.at), { addSuffix: true })}</span>
                                            <span className={styles.icons}>
                                                {item.document ? <Link href={item.document} aria-label={`Invoice for ${item.what}`} title="Invoice"><FileText aria-hidden="true" /></Link> : null}
                                                <Link href={item.href} aria-label={`Open ${item.what}`} title="Open"><ArrowUpRight aria-hidden="true" /></Link>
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
