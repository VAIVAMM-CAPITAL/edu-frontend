"use client";
import Link from "next/link";
import { Receipt, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LearningPageHeader, LearningSurface, Panel } from "@/components/learning/learning-surface";
import { StatusPill, type StatusTone } from "@/components/learning/status-pill";
import { sentenceCaseEnum } from "@/components/learning/format";
import { MembershipCard } from "@/features/plans/components/membership-card";
import { paymentItemLabel, useMyPayments } from "@/features/plans/plans.api";
import { formatMoney } from "@/lib/market";
import { useAuthStore } from "@/lib/store/auth-store";

const tone = (status: string): StatusTone => (status === "COMPLETED" ? "ok" : status === "PENDING" ? "warn" : status === "CANCELLED" ? "neutral" : "risk");
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** The learner's own payments: modules, plans and plan upgrades. */
export default function MyPaymentsPage() {
    const user = useAuthStore((state) => state.user);
    const payments = useMyPayments();
    return (
        <LearningSurface>
            <LearningPageHeader
                eyebrow="Account"
                title="My payments"
                description={`Every module, plan and upgrade you paid for.${user?.publicId ? ` Quote your Account ID ${user.publicId} and the payment ID when you contact support.` : ""}`}
            />
            <div className="space-y-6">
                <MembershipCard />
                {payments.isLoading ? (
                    <div className="space-y-3">
                        <Skeleton className="h-20" />
                        <Skeleton className="h-20" />
                    </div>
                ) : payments.isError ? (
                    <Panel className="p-6 text-center">
                        <p className="font-medium">Your payments could not be loaded.</p>
                        <Button variant="outline" className="mt-4 gap-2" onClick={() => void payments.refetch()}>
                            <RefreshCw className="h-4 w-4" />
                            Try again
                        </Button>
                    </Panel>
                ) : (payments.data ?? []).length === 0 ? (
                    <Panel className="flex flex-col items-center gap-3 p-10 text-center">
                        <Receipt className="h-10 w-10 text-[var(--ls-accent)]" />
                        <p className="font-semibold">No payments yet</p>
                        <Button asChild variant="outline">
                            <Link href="/learner/courses">Browse modules</Link>
                        </Button>
                    </Panel>
                ) : (
                    <Panel className="divide-y divide-[var(--ls-divider)]">
                        {(payments.data ?? []).map((payment) => (
                            <div key={payment.paymentId} className="flex flex-wrap items-start justify-between gap-3 p-4" data-testid="my-payment">
                                <div className="min-w-0">
                                    <p className="font-medium">{paymentItemLabel(payment)}</p>
                                    <p className="text-xs text-[var(--ls-ink-quiet)]">
                                        {when(payment.createdAt)} · {payment.itemType === "PLAN" ? "Membership plan" : "Module"} · Payment ID{" "}
                                        <span className="font-mono">{payment.paymentId}</span>
                                    </p>
                                    {payment.gst?.applies && Number(payment.gst.totalGst) > 0 && (
                                        <p className="mt-1 text-xs text-[var(--ls-ink-quiet)]" data-testid="payment-gst">
                                            Includes GST {formatMoney(payment.gst.totalGst, payment.currency)} ({Number(payment.gst.igst) > 0 ? `IGST ${payment.gst.ratePercent}% ${formatMoney(payment.gst.igst, payment.currency)}` : `CGST ${payment.gst.ratePercent / 2}% ${formatMoney(payment.gst.cgst, payment.currency)} + SGST ${payment.gst.ratePercent / 2}% ${formatMoney(payment.gst.sgst, payment.currency)}`}) on a taxable value of {formatMoney(payment.gst.taxableValue, payment.currency)}
                                        </p>
                                    )}
                                    {Number(payment.upgradeCredit || 0) > 0 && (
                                        <p className="mt-1 text-xs text-[var(--ls-ink-quiet)]">
                                            Plan price {formatMoney(payment.originalAmount ?? payment.amount, payment.currency)} − {formatMoney(payment.upgradeCredit!, payment.currency)} credit for
                                            your earlier payments
                                        </p>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-3">
                                    <span className="text-sm font-semibold">{formatMoney(payment.amount, payment.currency)}</span>
                                    <StatusPill tone={tone(payment.status)}>{sentenceCaseEnum(payment.status)}</StatusPill>
                                    {payment.status === "COMPLETED" && (
                                        <Button asChild size="sm" variant="outline">
                                            <Link href={`/learner/invoices/${encodeURIComponent(payment.paymentId)}`}>View invoice</Link>
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </Panel>
                )}
            </div>
        </LearningSurface>
    );
}
