"use client";
import { useEffect, useState } from "react";
import { Crown, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { LearningPageHeader, LearningSurface, Panel } from "@/components/learning/learning-surface";
import { formatMoney } from "@/lib/market";
import { useAdminPlans, useUpdatePlan, type AdminPlan, type AdminPlansResponse } from "@/features/plans/plans.api";

const COUNTRY: Record<string, string> = { US: "United States", UK: "United Kingdom", AE: "UAE", IN: "India", SG: "Singapore", MY: "Malaysia" };

interface Draft {
    name: string;
    tagline: string;
    features: string;
    isActive: boolean;
    prices: Record<string, { amount: string; compareAt: string }>;
    courseIds: string[];
}

const toDraft = (plan: AdminPlan): Draft => ({
    name: plan.name,
    tagline: plan.tagline ?? "",
    features: plan.features.join("\n"),
    isActive: plan.isActive,
    prices: Object.fromEntries(plan.prices.map((price) => [price.market, { amount: price.amount ?? "", compareAt: price.compareAtAmount ?? "" }])),
    courseIds: plan.courseIds,
});

function PlanEditor({ plan, modules }: { plan: AdminPlan; modules: AdminPlansResponse["modules"] }) {
    const update = useUpdatePlan();
    const [draft, setDraft] = useState<Draft>(() => toDraft(plan));
    useEffect(() => setDraft(toDraft(plan)), [plan]);

    async function save() {
        const prices = plan.prices.map((price) => {
            const entry = draft.prices[price.market] ?? { amount: "", compareAt: "" };
            const amount = entry.amount.trim() ? Number(entry.amount) : null;
            const compareAtAmount = entry.compareAt.trim() ? Number(entry.compareAt) : null;
            return { market: price.market, amount, compareAtAmount };
        });
        if (prices.some((price) => (price.amount !== null && !(price.amount > 0)) || (price.compareAtAmount !== null && !(price.compareAtAmount > 0)))) {
            toast.error("Prices must be numbers above zero, or empty to take the plan off sale in that country.");
            return;
        }
        try {
            await update.mutateAsync({
                planId: plan.planId,
                input: {
                    name: draft.name,
                    tagline: draft.tagline || null,
                    features: draft.features.split("\n").map((line) => line.trim()).filter(Boolean),
                    isActive: draft.isActive,
                    prices,
                    ...(plan.includesAllModules ? {} : { courseIds: draft.courseIds }),
                },
            });
            toast.success(`${draft.name} saved`);
        } catch (error) {
            toast.error((error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message?.toString() ?? "The plan could not be saved.");
        }
    }

    const toggleModule = (courseId: string, on: boolean) =>
        setDraft((current) => ({ ...current, courseIds: on ? [...current.courseIds, courseId] : current.courseIds.filter((id) => id !== courseId) }));

    return (
        <Panel className="space-y-5 p-5" data-testid="admin-plan">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--ls-accent-tint)] text-[var(--ls-accent)]"><Crown className="h-5 w-5" /></span>
                    <div>
                        <p className="text-xs uppercase tracking-wider text-[var(--ls-ink-quiet)]">Level {plan.tier}</p>
                        <h2 className="text-lg font-semibold">{plan.name}</h2>
                        <p className="text-xs text-[var(--ls-ink-quiet)]">{plan.members} active member{plan.members === 1 ? "" : "s"}</p>
                    </div>
                </div>
                <label className="flex items-center gap-2 text-sm">
                    <Switch checked={draft.isActive} onCheckedChange={(isActive) => setDraft({ ...draft, isActive })} aria-label="On sale" />
                    On sale
                </label>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                    <Label htmlFor={`name-${plan.planId}`}>Name</Label>
                    <Input id={`name-${plan.planId}`} value={draft.name} maxLength={80} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor={`tagline-${plan.planId}`}>Tagline</Label>
                    <Input id={`tagline-${plan.planId}`} value={draft.tagline} maxLength={300} onChange={(event) => setDraft({ ...draft, tagline: event.target.value })} />
                </div>
            </div>

            <div className="space-y-2">
                <p className="text-sm font-medium">Price per country</p>
                <p className="text-xs text-[var(--ls-ink-quiet)]">Each price is in that country&apos;s currency. Leave it empty to keep the plan off sale there.</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {plan.prices.map((price) => (
                        <div key={price.market} className="rounded-lg border border-[var(--ls-divider)] p-3">
                            <p className="text-xs font-semibold">{COUNTRY[price.market] ?? price.market} · {price.currency}</p>
                            <div className="mt-2 grid grid-cols-2 gap-2">
                                <Input
                                    aria-label={`${plan.name} price in ${price.currency}`}
                                    inputMode="decimal"
                                    placeholder="Price"
                                    value={draft.prices[price.market]?.amount ?? ""}
                                    onChange={(event) => setDraft({ ...draft, prices: { ...draft.prices, [price.market]: { ...draft.prices[price.market], amount: event.target.value } } })}
                                />
                                <Input
                                    aria-label={`${plan.name} listed price in ${price.currency}`}
                                    inputMode="decimal"
                                    placeholder="Listed at"
                                    value={draft.prices[price.market]?.compareAt ?? ""}
                                    onChange={(event) => setDraft({ ...draft, prices: { ...draft.prices, [price.market]: { ...draft.prices[price.market], compareAt: event.target.value } } })}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-1.5">
                    <Label htmlFor={`features-${plan.planId}`}>Plan includes (one per line)</Label>
                    <Textarea id={`features-${plan.planId}`} rows={9} value={draft.features} onChange={(event) => setDraft({ ...draft, features: event.target.value })} />
                </div>
                <div className="space-y-2">
                    <p className="text-sm font-medium">Modules in this plan</p>
                    {plan.includesAllModules ? (
                        <p className="rounded-lg bg-[var(--ls-accent-tint)] p-3 text-sm">Every published module, including modules published later. Members get no module suggestions.</p>
                    ) : (
                        <ul className="max-h-64 space-y-1.5 overflow-y-auto rounded-lg border border-[var(--ls-divider)] p-3">
                            {modules.map((module) => (
                                <li key={module.courseId} className="flex items-center gap-2 text-sm">
                                    <Checkbox
                                        id={`${plan.planId}-${module.courseId}`}
                                        checked={draft.courseIds.includes(module.courseId)}
                                        onCheckedChange={(checked) => toggleModule(module.courseId, checked === true)}
                                    />
                                    <label htmlFor={`${plan.planId}-${module.courseId}`} className="flex-1 cursor-pointer">
                                        {module.title}
                                        {module.status !== "PUBLISHED" && <span className="ml-1 text-xs text-[var(--ls-ink-quiet)]">({module.status.toLowerCase()})</span>}
                                    </label>
                                </li>
                            ))}
                        </ul>
                    )}
                    <p className="text-xs text-[var(--ls-ink-quiet)]">A module you add is given to current members straight away. Removing one keeps it for people who already have it.</p>
                </div>
            </div>

            <div className="space-y-2">
                <p className="text-sm font-medium">Members on this plan ({plan.memberList.length})</p>
                {plan.memberList.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[var(--ls-divider)] p-3 text-xs text-[var(--ls-ink-quiet)]">No one has this as their current plan yet.</p>
                ) : (
                    <div className="overflow-x-auto rounded-lg border border-[var(--ls-divider)]">
                        <table className="w-full min-w-[40rem] text-left text-sm">
                            <thead className="bg-[var(--ls-accent-tint)] text-xs text-[var(--ls-ink-quiet)]">
                                <tr>
                                    <th className="px-3 py-2 font-medium">Member</th>
                                    <th className="px-3 py-2 font-medium">Account ID</th>
                                    <th className="px-3 py-2 font-medium">Joined plan</th>
                                    <th className="px-3 py-2 font-medium">How</th>
                                    <th className="px-3 py-2 font-medium">Paid</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--ls-divider)]">
                                {plan.memberList.map((member) => (
                                    <tr key={member.userId}>
                                        <td className="px-3 py-2">
                                            <span className="font-medium">{[member.firstName, member.lastName].filter(Boolean).join(" ") || member.email}</span>
                                            <span className="block text-xs text-[var(--ls-ink-quiet)]">{member.email}</span>
                                        </td>
                                        <td className="px-3 py-2 font-mono text-xs">{member.publicId ?? "—"}</td>
                                        <td className="px-3 py-2 text-xs">{new Date(member.since).toLocaleDateString(undefined, { dateStyle: "medium" })}</td>
                                        <td className="px-3 py-2 text-xs">{member.upgradedFromPlanName ? `Upgraded from ${member.upgradedFromPlanName}` : "New membership"}</td>
                                        <td className="px-3 py-2 text-xs">
                                            {member.amount !== null && member.currency ? formatMoney(member.amount, member.currency) : "—"}
                                            {Number(member.upgradeCredit || 0) > 0 && member.currency && (
                                                <span className="block text-[11px] text-[var(--ls-ink-quiet)]">after {formatMoney(member.upgradeCredit!, member.currency)} credit</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setDraft(toDraft(plan))} disabled={update.isPending}>Reset</Button>
                <Button onClick={() => void save()} disabled={update.isPending} className="gap-2">
                    {update.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save plan
                </Button>
            </div>
        </Panel>
    );
}

/** Admin: the membership plans, their country prices and the modules each gives. */
export default function AdminPlansPage() {
    const query = useAdminPlans();
    return (
        <LearningSurface width="wide">
            <LearningPageHeader title="Membership plans" description="Prices per country, what each plan includes and which modules it gives. A paid plan enrols the member in its modules." />
            {query.isLoading ? (
                <div className="space-y-4">
                    <Skeleton className="h-72" />
                    <Skeleton className="h-72" />
                </div>
            ) : query.isError ? (
                <Panel className="p-6 text-center">
                    <p className="font-medium">Plans could not be loaded.</p>
                    <Button variant="outline" className="mt-4 gap-2" onClick={() => void query.refetch()}><RefreshCw className="h-4 w-4" />Try again</Button>
                </Panel>
            ) : (
                <div className="space-y-6">
                    {query.data!.data.map((plan) => (
                        <PlanEditor key={plan.planId} plan={plan} modules={query.data!.modules} />
                    ))}
                </div>
            )}
        </LearningSurface>
    );
}
