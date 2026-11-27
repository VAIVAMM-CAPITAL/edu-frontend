"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Crown, Loader2, PlayCircle, RefreshCw, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { LearningPageHeader, LearningSurface, Panel } from "@/components/learning/learning-surface";
import { StatusPill } from "@/components/learning/status-pill";
import { formatMoney, MARKETS } from "@/lib/market";
import { cn } from "@/lib/utils";
import { useAdminPlans, useUpdatePlan, type AdminPlan, type AdminPlanSection, type AdminPlansResponse } from "@/features/plans/plans.api";

interface Draft {
    name: string;
    tagline: string;
    features: string;
    isActive: boolean;
    prices: Record<string, { amount: string; compareAt: string }>;
    /** The submodules the plan gives. */
    sectionIds: string[];
}

const toDraft = (plan: AdminPlan): Draft => ({
    name: plan.name,
    tagline: plan.tagline ?? "",
    features: plan.features.join("\n"),
    isActive: plan.isActive,
    prices: Object.fromEntries(plan.prices.map((price) => [price.market, { amount: price.amount ?? "", compareAt: price.compareAtAmount ?? "" }])),
    sectionIds: [...plan.sectionIds].sort(),
});

const sameDraft = (a: Draft, b: Draft) => JSON.stringify({ ...a, sectionIds: [...a.sectionIds].sort() }) === JSON.stringify({ ...b, sectionIds: [...b.sectionIds].sort() });

const market = (code: string) => MARKETS.find((item) => item.code === code);
const featureLines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);

/** A price field: empty (off sale there) or a number above zero. */
function priceProblem(entry: { amount: string; compareAt: string }): string | null {
    const amount = entry.amount.trim();
    const listed = entry.compareAt.trim();
    if (amount && (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !(Number(amount) > 0))) return "Enter a price above zero with at most two decimals, or leave it empty.";
    if (listed && (!/^\d+(?:\.\d{1,2})?$/.test(listed) || !(Number(listed) > 0))) return "Enter a listed price above zero with at most two decimals, or leave it empty.";
    if (listed && !amount) return "Add a price before a listed price.";
    if (listed && Number(listed) <= Number(amount)) return "The listed price should be higher than the price.";
    return null;
}

/** Native checkbox, so a module can show "some submodules" (mixed). */
function TriCheckbox({ checked, mixed, onChange, label, id }: { checked: boolean; mixed: boolean; onChange: (on: boolean) => void; label: string; id: string }) {
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (ref.current) ref.current.indeterminate = mixed;
    }, [mixed]);
    return <input ref={ref} id={id} type="checkbox" aria-label={label} checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--ls-accent-ink)]" />;
}

function ContentPicker({ plan, modules, sections, selected, onChange }: { plan: AdminPlan; modules: AdminPlansResponse["modules"]; sections: AdminPlanSection[]; selected: string[]; onChange: (sectionIds: string[]) => void }) {
    const [open, setOpen] = useState<string[]>([]);
    const chosen = new Set(selected);
    const groups = modules
        .map((module) => ({ module, parts: sections.filter((section) => section.courseId === module.courseId) }))
        .filter((group) => group.parts.length > 0);
    const set = (ids: string[], on: boolean) => {
        const next = new Set(chosen);
        for (const id of ids) {
            if (on) next.add(id);
            else next.delete(id);
        }
        onChange([...next]);
    };
    const totals = groups.reduce(
        (sum, { parts }) => {
            const picked = parts.filter((part) => chosen.has(part.sectionId));
            return { modules: sum.modules + (picked.length ? 1 : 0), parts: sum.parts + picked.length, videos: sum.videos + picked.reduce((count, part) => count + part.videoCount, 0) };
        },
        { modules: 0, parts: 0, videos: 0 },
    );

    if (plan.includesAllModules) {
        return (
            <div className="rounded-lg border border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] p-4 text-sm">
                <p className="font-medium text-[var(--ls-ink)]">Every published module</p>
                <p className="mt-1 text-[var(--ls-ink-quiet)]">{plan.name} always includes all modules, including any published later. There is nothing to choose here.</p>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <p className="text-sm text-[var(--ls-ink-quiet)]" data-testid="content-summary">
                <span className="font-medium text-[var(--ls-ink)]">{totals.modules} module{totals.modules === 1 ? "" : "s"}</span> · {totals.parts} submodule{totals.parts === 1 ? "" : "s"} · {totals.videos} video{totals.videos === 1 ? "" : "s"}
            </p>
            <ul className="divide-y divide-[var(--ls-divider)] rounded-lg border border-[var(--ls-divider)]">
                {groups.map(({ module, parts }) => {
                    const ids = parts.map((part) => part.sectionId);
                    const picked = ids.filter((id) => chosen.has(id)).length;
                    const expanded = open.includes(module.courseId);
                    const videos = parts.reduce((count, part) => count + part.videoCount, 0);
                    return (
                        <li key={module.courseId}>
                            <div className="flex items-center gap-3 px-4 py-3">
                                <TriCheckbox id={`${plan.planId}-${module.courseId}`} label={`Include all of ${module.title}`} checked={picked === ids.length} mixed={picked > 0 && picked < ids.length} onChange={(on) => set(ids, on)} />
                                <label htmlFor={`${plan.planId}-${module.courseId}`} className="min-w-0 flex-1 cursor-pointer">
                                    <span className="block truncate text-sm font-medium text-[var(--ls-ink)]">{module.title}</span>
                                    <span className="block text-xs text-[var(--ls-ink-quiet)]">{picked === ids.length ? "Whole module" : picked ? `${picked} of ${ids.length} submodules` : "Not included"} · {videos} videos</span>
                                </label>
                                <Button type="button" variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs" aria-expanded={expanded} aria-controls={`${plan.planId}-${module.courseId}-parts`} onClick={() => setOpen((current) => (expanded ? current.filter((id) => id !== module.courseId) : [...current, module.courseId]))}>
                                    Submodules
                                    <ChevronDown className={cn("h-4 w-4 transition-transform motion-reduce:transition-none", expanded && "rotate-180")} aria-hidden="true" />
                                </Button>
                            </div>
                            {expanded && (
                                <ul id={`${plan.planId}-${module.courseId}-parts`} className="space-y-1 border-t border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] px-4 py-3 pl-11">
                                    {parts.map((part) => (
                                        <li key={part.sectionId} className="flex items-center gap-3">
                                            <input id={`${plan.planId}-${part.sectionId}`} type="checkbox" checked={chosen.has(part.sectionId)} onChange={(event) => set([part.sectionId], event.target.checked)} className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--ls-accent-ink)]" />
                                            <label htmlFor={`${plan.planId}-${part.sectionId}`} className="flex flex-1 cursor-pointer items-center justify-between gap-3 py-1 text-sm">
                                                <span className="min-w-0 truncate text-[var(--ls-ink)]">{part.title}</span>
                                                <span className="shrink-0 text-xs tabular-nums text-[var(--ls-ink-quiet)]">{part.videoCount} videos</span>
                                            </label>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ul>
            <p className="text-xs text-[var(--ls-ink-quiet)]">Anything you add is given to current members straight away. Removing something keeps it for people who already have it.</p>
        </div>
    );
}

function PlanEditor({ plan, modules, sections, hidden, onDirtyChange }: { plan: AdminPlan; modules: AdminPlansResponse["modules"]; sections: AdminPlanSection[]; hidden: boolean; onDirtyChange: (dirty: boolean) => void }) {
    const update = useUpdatePlan();
    const saved = useMemo(() => toDraft(plan), [plan]);
    const [draft, setDraft] = useState<Draft>(saved);
    useEffect(() => setDraft(saved), [saved]);
    const dirty = !sameDraft(draft, saved);
    useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
    const problems = plan.prices.map((price) => priceProblem(draft.prices[price.market] ?? { amount: "", compareAt: "" }));
    const invalid = problems.some(Boolean) || !draft.name.trim();

    async function save() {
        if (invalid) {
            toast.error("Fix the highlighted fields before saving.");
            return;
        }
        const prices = plan.prices.map((price) => {
            const entry = draft.prices[price.market] ?? { amount: "", compareAt: "" };
            // Round explicitly to avoid floating-point representation issues (e.g. 3499.1 → 3499.1000...01).
            return { market: price.market, amount: entry.amount.trim() ? Math.round(Number(entry.amount) * 100) / 100 : null, compareAtAmount: entry.compareAt.trim() ? Math.round(Number(entry.compareAt) * 100) / 100 : null };
        });
        try {
            await update.mutateAsync({
                planId: plan.planId,
                input: {
                    name: draft.name.trim(),
                    tagline: draft.tagline.trim() || null,
                    features: featureLines(draft.features),
                    isActive: draft.isActive,
                    prices,
                    // The exact submodules, so a plan that gives part of a module keeps that split.
                    ...(plan.includesAllModules ? {} : { sectionIds: draft.sectionIds }),
                },
            });
            toast.success(`${draft.name.trim()} saved`);
        } catch (error) {
            toast.error((error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message?.toString() ?? "The plan could not be saved.");
        }
    }

    const setPrice = (code: string, field: "amount" | "compareAt", value: string) =>
        setDraft((current) => ({ ...current, prices: { ...current.prices, [code]: { ...(current.prices[code] ?? { amount: "", compareAt: "" }), [field]: value } } }));
    const priced = plan.prices.filter((price) => draft.prices[price.market]?.amount.trim()).length;

    return (
        <section hidden={hidden} aria-label={`${plan.name} settings`} data-testid="admin-plan" className="space-y-4">
            <Panel className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--ls-divider)] px-5 py-4">
                    <div className="min-w-0">
                        <p className="text-xs font-medium uppercase tracking-wider text-[var(--ls-ink-quiet)]">Level {plan.tier}</p>
                        <h2 className="truncate text-lg font-semibold text-[var(--ls-ink)]">{draft.name.trim() || plan.name}</h2>
                    </div>
                    <label className="flex items-center gap-3 rounded-full border border-[var(--ls-divider)] px-3 py-1.5 text-sm">
                        <Switch checked={draft.isActive} onCheckedChange={(isActive) => setDraft({ ...draft, isActive })} aria-label="On sale" />
                        <span className="font-medium">{draft.isActive ? "On sale" : "Off sale"}</span>
                    </label>
                </div>

                <Tabs defaultValue="details" className="px-5 pb-5 pt-4">
                    <TabsList className="h-auto flex-wrap justify-start gap-1 bg-[var(--ls-paper-quiet)]">
                        <TabsTrigger value="details">Details</TabsTrigger>
                        <TabsTrigger value="pricing">Pricing{problems.some(Boolean) && <span className="ml-1.5 h-1.5 w-1.5 rounded-full bg-destructive" aria-label="has errors" />}</TabsTrigger>
                        <TabsTrigger value="content">Content</TabsTrigger>
                        <TabsTrigger value="members">Members ({plan.memberList.length})</TabsTrigger>
                    </TabsList>

                    <TabsContent value="details" className="mt-5 space-y-5">
                        <div className="grid gap-4 md:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor={`name-${plan.planId}`}>Plan name</Label>
                                <Input id={`name-${plan.planId}`} value={draft.name} maxLength={80} onChange={(event) => setDraft({ ...draft, name: event.target.value })} aria-invalid={!draft.name.trim() || undefined} />
                                {!draft.name.trim() && <p className="text-xs text-destructive">Enter a plan name.</p>}
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor={`tagline-${plan.planId}`}>Tagline</Label>
                                <Input id={`tagline-${plan.planId}`} value={draft.tagline} maxLength={300} placeholder="One line that sums up the plan" onChange={(event) => setDraft({ ...draft, tagline: event.target.value })} />
                            </div>
                        </div>
                        <div className="grid gap-4 lg:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor={`features-${plan.planId}`}>What members get</Label>
                                <Textarea id={`features-${plan.planId}`} rows={10} value={draft.features} onChange={(event) => setDraft({ ...draft, features: event.target.value })} aria-describedby={`features-help-${plan.planId}`} />
                                <p id={`features-help-${plan.planId}`} className="text-xs text-[var(--ls-ink-quiet)]">One benefit per line.</p>
                            </div>
                            <div className="space-y-1.5">
                                <p className="text-sm font-medium">Preview</p>
                                <ul className="space-y-2 rounded-lg border border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] p-4 text-sm" aria-label="Benefits preview">
                                    {featureLines(draft.features).length ? featureLines(draft.features).map((line, index) => (
                                        <li key={`${line}-${index}`} className="flex gap-2 text-[var(--ls-ink)]"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ls-accent)]" aria-hidden="true" />{line}</li>
                                    )) : <li className="text-[var(--ls-ink-quiet)]">No benefits listed yet.</li>}
                                </ul>
                            </div>
                        </div>
                    </TabsContent>

                    <TabsContent value="pricing" className="mt-5 space-y-3">
                        <p className="text-sm text-[var(--ls-ink-quiet)]">Each price is in that country&apos;s currency and includes tax. Leave a price empty to keep the plan off sale there. <span className="font-medium text-[var(--ls-ink)]">{priced} of {plan.prices.length} countries priced.</span></p>
                        <div className="overflow-x-auto rounded-lg border border-[var(--ls-divider)]">
                            <table className="w-full min-w-[36rem] text-sm">
                                <thead className="bg-[var(--ls-paper-quiet)] text-xs text-[var(--ls-ink-quiet)]">
                                    <tr>
                                        <th scope="col" className="px-4 py-2.5 text-left font-semibold">Country</th>
                                        <th scope="col" className="px-4 py-2.5 text-left font-semibold">Price</th>
                                        <th scope="col" className="px-4 py-2.5 text-left font-semibold">Listed at (optional)</th>
                                        <th scope="col" className="px-4 py-2.5 text-left font-semibold">Members see</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--ls-divider)]">
                                    {plan.prices.map((price, index) => {
                                        const entry = draft.prices[price.market] ?? { amount: "", compareAt: "" };
                                        const info = market(price.market);
                                        const problem = problems[index];
                                        const amount = Number(entry.amount);
                                        const listed = Number(entry.compareAt);
                                        return (
                                            <tr key={price.market} className="align-middle">
                                                <th scope="row" className="whitespace-nowrap px-4 py-3 text-left font-medium text-[var(--ls-ink)]">
                                                    <span aria-hidden="true" className="mr-2">{info?.flag}</span>{info?.name ?? price.market}
                                                    <span className="ml-1.5 text-xs font-normal text-[var(--ls-ink-quiet)]">{price.currency}</span>
                                                </th>
                                                <td className="px-4 py-2">
                                                    <Input aria-label={`${plan.name} price in ${price.currency}`} inputMode="decimal" placeholder="Off sale" value={entry.amount} onChange={(event) => setPrice(price.market, "amount", event.target.value)} aria-invalid={problem ? true : undefined} className="h-9 max-w-[10rem]" />
                                                    {problem && <p className="mt-1 max-w-[16rem] text-xs text-destructive">{problem}</p>}
                                                </td>
                                                <td className="px-4 py-2">
                                                    <Input aria-label={`${plan.name} listed price in ${price.currency}`} inputMode="decimal" placeholder="—" value={entry.compareAt} onChange={(event) => setPrice(price.market, "compareAt", event.target.value)} className="h-9 max-w-[10rem]" />
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-[var(--ls-ink)]">
                                                    {!entry.amount.trim() ? <span className="text-[var(--ls-ink-quiet)]">Not on sale</span> : problem || !(amount > 0) ? <span className="text-[var(--ls-ink-quiet)]">—</span> : (
                                                        <>
                                                            <span className="font-medium tabular-nums">{formatMoney(String(amount), price.currency)}</span>
                                                            {listed > amount && <span className="ml-2 text-xs text-[var(--ls-ink-quiet)] line-through tabular-nums">{formatMoney(String(listed), price.currency)}</span>}
                                                            {listed > amount && <span className="ml-2 text-xs font-medium text-[var(--ls-accent-ink)]">Save {Math.round((1 - amount / listed) * 100)}%</span>}
                                                        </>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </TabsContent>

                    <TabsContent value="content" className="mt-5">
                        <ContentPicker plan={plan} modules={modules} sections={sections} selected={draft.sectionIds} onChange={(sectionIds) => setDraft((current) => ({ ...current, sectionIds }))} />
                    </TabsContent>

                    <TabsContent value="members" className="mt-5">
                        {plan.memberList.length === 0 ? (
                            <p className="rounded-lg border border-dashed border-[var(--ls-divider)] p-6 text-center text-sm text-[var(--ls-ink-quiet)]">No one has {plan.name} as their current plan yet.</p>
                        ) : (
                            <div className="overflow-x-auto rounded-lg border border-[var(--ls-divider)]">
                                <table className="w-full min-w-[40rem] text-left text-sm">
                                    <thead className="bg-[var(--ls-paper-quiet)] text-xs text-[var(--ls-ink-quiet)]">
                                        <tr>
                                            <th scope="col" className="px-4 py-2.5 font-semibold">Member</th>
                                            <th scope="col" className="px-4 py-2.5 font-semibold">Account ID</th>
                                            <th scope="col" className="px-4 py-2.5 font-semibold">Joined plan</th>
                                            <th scope="col" className="px-4 py-2.5 font-semibold">How</th>
                                            <th scope="col" className="px-4 py-2.5 text-right font-semibold">Paid</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--ls-divider)]">
                                        {plan.memberList.map((member) => (
                                            <tr key={member.userId}>
                                                <td className="px-4 py-3">
                                                    <span className="font-medium text-[var(--ls-ink)]">{[member.firstName, member.lastName].filter(Boolean).join(" ") || member.email}</span>
                                                    <span className="block text-xs text-[var(--ls-ink-quiet)]">{member.email}</span>
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{member.publicId ?? "—"}</td>
                                                <td className="whitespace-nowrap px-4 py-3 text-xs">{new Date(member.since).toLocaleDateString(undefined, { dateStyle: "medium" })}</td>
                                                <td className="px-4 py-3 text-xs">{member.upgradedFromPlanName ? `Upgraded from ${member.upgradedFromPlanName}` : "New membership"}</td>
                                                <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums">
                                                    {member.amount !== null && member.currency ? formatMoney(member.amount, member.currency) : "—"}
                                                    {Number(member.upgradeCredit || 0) > 0 && member.currency && <span className="block text-[11px] text-[var(--ls-ink-quiet)]">after {formatMoney(member.upgradeCredit!, member.currency)} credit</span>}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </TabsContent>
                </Tabs>
            </Panel>

            {/* Appears only while there is something to save, and stays in reach while scrolling. */}
            {(dirty || update.isPending) && (
                <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ls-accent)] bg-[var(--ls-paper)] px-5 py-3 shadow-[0_12px_30px_-20px_rgba(23,19,14,0.45)]" data-testid="plan-save-bar">
                    <p className="text-sm font-medium text-[var(--ls-ink)]" role="status">{update.isPending ? "Saving…" : `Unsaved changes to ${draft.name.trim() || plan.name}`}</p>
                    <div className="flex gap-2">
                        <Button variant="ghost" onClick={() => setDraft(saved)} disabled={update.isPending}>Discard</Button>
                        <Button onClick={() => void save()} disabled={update.isPending} className="gap-2">
                            {update.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            Save plan
                        </Button>
                    </div>
                </div>
            )}
        </section>
    );
}

/** Admin: the membership plans, their country prices and what each gives. */
export default function AdminPlansPage() {
    const query = useAdminPlans();
    const plans = useMemo(() => query.data?.data ?? [], [query.data]);
    const [selected, setSelected] = useState<string | null>(null);
    const [dirty, setDirty] = useState<Record<string, boolean>>({});
    const active = selected ?? plans[0]?.planId ?? null;
    const anyDirty = Object.values(dirty).some(Boolean);

    // Warn before leaving the page with unsaved plan changes.
    useEffect(() => {
        if (!anyDirty) return;
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [anyDirty]);

    const markers = useMemo(() => Object.fromEntries(plans.map((plan) => [plan.planId, (value: boolean) => setDirty((current) => (current[plan.planId] === value ? current : { ...current, [plan.planId]: value }))])), [plans]);

    return (
        <LearningSurface width="wide">
            <LearningPageHeader title="Membership plans" description="Choose a plan to edit its details, country prices, the modules it gives and see its members." />
            {query.isLoading ? (
                <div className="space-y-4">
                    <div className="grid gap-3 md:grid-cols-3">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-32 rounded-xl" />)}</div>
                    <Skeleton className="h-96 rounded-xl" />
                </div>
            ) : query.isError ? (
                <Panel className="p-6 text-center">
                    <p className="font-medium">Plans could not be loaded.</p>
                    <Button variant="outline" className="mt-4 gap-2" onClick={() => void query.refetch()}><RefreshCw className="h-4 w-4" />Try again</Button>
                </Panel>
            ) : (
                <div className="space-y-5">
                    <div role="tablist" aria-label="Plans" className="grid gap-3 md:grid-cols-3">
                        {plans.map((plan) => {
                            const isActive = plan.planId === active;
                            const india = plan.prices.find((price) => price.market === "IN");
                            const priced = plan.prices.filter((price) => price.amount).length;
                            return (
                                <button
                                    key={plan.planId}
                                    type="button"
                                    role="tab"
                                    aria-selected={isActive}
                                    aria-controls={`plan-${plan.planId}`}
                                    onClick={() => setSelected(plan.planId)}
                                    data-testid="plan-switch"
                                    className={cn(
                                        "rounded-xl border bg-[var(--ls-paper)] p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ls-accent)]",
                                        isActive ? "border-2 border-[var(--ls-accent)] shadow-sm" : "border-[var(--ls-divider)] hover:border-[var(--ls-accent)]/60",
                                    )}
                                >
                                    <span className="flex items-start justify-between gap-2">
                                        <span className="flex min-w-0 items-center gap-2.5">
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ls-accent-tint)] text-[var(--ls-accent-ink)]"><Crown className="h-4 w-4" aria-hidden="true" /></span>
                                            <span className="min-w-0">
                                                <span className="block text-[11px] font-medium uppercase tracking-wider text-[var(--ls-ink-quiet)]">Level {plan.tier}</span>
                                                <span className="block truncate font-semibold text-[var(--ls-ink)]">{plan.name}</span>
                                            </span>
                                        </span>
                                        <StatusPill tone={plan.isActive ? "ok" : "neutral"}>{plan.isActive ? "On sale" : "Off sale"}</StatusPill>
                                    </span>
                                    <span className="mt-3 block text-lg font-semibold tabular-nums text-[var(--ls-ink)]">
                                        {india?.amount ? formatMoney(india.amount, india.currency) : "Not priced in India"}
                                        <span className="ml-1.5 text-xs font-normal text-[var(--ls-ink-quiet)]">{priced} of {plan.prices.length} countries</span>
                                    </span>
                                    <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ls-ink-quiet)]">
                                        <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" />{plan.members} member{plan.members === 1 ? "" : "s"}</span>
                                        <span className="inline-flex items-center gap-1"><PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />{plan.includesAllModules ? "All modules" : `${plan.videoCount} videos`}</span>
                                        {dirty[plan.planId] && <span className="font-medium text-[var(--ls-accent-ink)]">Unsaved changes</span>}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    {plans.map((plan) => (
                        <div key={plan.planId} id={`plan-${plan.planId}`} role="tabpanel" hidden={plan.planId !== active}>
                            <PlanEditor plan={plan} modules={query.data!.modules} sections={query.data!.sections ?? []} hidden={plan.planId !== active} onDirtyChange={markers[plan.planId]} />
                        </div>
                    ))}
                </div>
            )}
        </LearningSurface>
    );
}
