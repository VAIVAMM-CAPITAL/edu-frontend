"use client";

import { AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Panel } from "@/components/learning/learning-surface";
import { StatusPill, type StatusTone } from "@/components/learning/status-pill";
import { cn } from "@/lib/utils";
import type { ReviewFormData as ReviewFormValues } from "@/features/courses/hooks/use-module-review";
import { CardTitle } from "./card-title";

interface ReviewPanelProps {
    state: { label: string; tone: StatusTone };
    courseStatus: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    reviewStatus?: "PENDING_REVIEW" | "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";
    form: UseFormReturn<ReviewFormValues>;
    reviewAction: "approve" | "changes" | "reject";
    setReviewAction: (value: "approve" | "changes" | "reject") => void;
    handleApprove: (data: ReviewFormValues) => void | Promise<void>;
    handleRequestChanges: (data: ReviewFormValues) => void | Promise<void>;
    handleReject: (data: ReviewFormValues) => void | Promise<void>;
    approveMutation: { isPending: boolean };
    requestChangesMutation: { isPending: boolean };
    rejectMutation: { isPending: boolean };
}

export function ReviewPanel({
    state,
    courseStatus,
    reviewStatus,
    form,
    reviewAction,
    setReviewAction,
    handleApprove,
    handleRequestChanges,
    handleReject,
    approveMutation,
    requestChangesMutation,
    rejectMutation,
}: ReviewPanelProps) {
    const isSubmitting = approveMutation.isPending || requestChangesMutation.isPending || rejectMutation.isPending;

    return (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-start">
            <Panel className="overflow-hidden">
                <CardTitle title="Current status" />
                <div className="space-y-3 p-5 text-sm">
                    <div className="flex items-center justify-between gap-3"><span className="text-[var(--ls-ink-quiet)]">Module</span><StatusPill tone={state.tone}>{state.label}</StatusPill></div>
                    <div className="flex items-center justify-between gap-3"><span className="text-[var(--ls-ink-quiet)]">Review</span><span className="font-medium text-[var(--ls-ink)]">{reviewStatus ? reviewStatus.replace(/_/g, " ").toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase()) : "Not submitted"}</span></div>
                    <p className="rounded-lg bg-[var(--ls-paper-quiet)] p-3 text-xs leading-relaxed text-[var(--ls-ink-quiet)]">
                        {courseStatus === "PUBLISHED" && reviewStatus === "APPROVED" ? "This module is live for learners. Use review actions only when an instructor resubmits changes." : reviewStatus === "PENDING_REVIEW" ? "Awaiting an admin decision. Approval publishes ready content; rejection or changes keeps the module off the public catalogue." : "Approve to publish ready content for learners."}
                    </p>
                </div>
            </Panel>
            <Panel className="overflow-hidden">
                <CardTitle title="Review decision" description="Notes stay internal unless you request changes." />
                <Form {...form}>
                    <form noValidate onSubmit={form.handleSubmit(reviewAction === "approve" ? handleApprove : reviewAction === "reject" ? handleReject : handleRequestChanges)} className="space-y-4 p-5">
                        <div role="radiogroup" aria-label="Decision" className="grid gap-2 sm:grid-cols-3">
                            {[
                                { value: "approve" as const, label: "Approve & publish", icon: CheckCircle2, tone: "text-[var(--ls-ok)]" },
                                { value: "changes" as const, label: "Request changes", icon: AlertCircle, tone: "text-[var(--ls-warn)]" },
                                { value: "reject" as const, label: "Reject", icon: XCircle, tone: "text-[var(--ls-risk)]" },
                            ].map((option) => (
                                <button key={option.value} type="button" role="radio" aria-checked={reviewAction === option.value} disabled={isSubmitting} onClick={() => setReviewAction(option.value)} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors", reviewAction === option.value ? "border-[var(--ls-accent)] bg-[var(--ls-accent-tint)] font-medium text-[var(--ls-ink)]" : "border-[var(--ls-divider)] text-[var(--ls-ink-quiet)] hover:bg-[var(--ls-paper-quiet)]")}>
                                    <option.icon className={cn("h-4 w-4 shrink-0", option.tone)} aria-hidden="true" />{option.label}
                                </button>
                            ))}
                        </div>
                        {reviewAction === "reject" ? (
                            <FormField control={form.control} name="rejectionReason" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Rejection reason</FormLabel>
                                    <FormControl><Textarea {...field} rows={4} placeholder="Why is this module rejected?" /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                        ) : (
                            <FormField control={form.control} name="reviewNotes" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>{reviewAction === "changes" ? "What needs to change" : "Notes (internal, optional)"}</FormLabel>
                                    <FormControl><Textarea {...field} rows={4} placeholder={reviewAction === "changes" ? "Explain what the instructor should fix…" : "Optional notes…"} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                        )}
                        <div className="flex justify-end">
                            {reviewAction === "approve" ? (
                                <Button type="submit" disabled={isSubmitting}>{approveMutation.isPending ? "Approving…" : "Approve & publish"}</Button>
                            ) : reviewAction === "changes" ? (
                                <Button variant="secondary" type="submit" disabled={isSubmitting}>{requestChangesMutation.isPending ? "Sending…" : "Request changes"}</Button>
                            ) : (
                                <Button variant="destructive" type="submit" disabled={isSubmitting}>{rejectMutation.isPending ? "Rejecting…" : "Reject module"}</Button>
                            )}
                        </div>
                    </form>
                </Form>
            </Panel>
        </div>
    );
}
