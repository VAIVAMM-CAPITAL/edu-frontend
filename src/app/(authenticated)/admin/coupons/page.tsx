"use client";
import { MARKETS } from "@/lib/market";
import { useEffect, useState } from "react";
import { Copy, Megaphone, RefreshCw, Sparkles, MoreHorizontal, Pencil, Plus, Power, PowerOff, Search, Tag, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { DataTableSkeleton } from "@/components/ui/data-table-skeleton";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    LearningPageHeader,
    LearningSurface,
    Panel,
} from "@/components/learning/learning-surface";
import { OpsList, OpsPager, ResultCount, type OpsColumn } from "@/components/learning/ops-list";
import { StatusPill } from "@/components/learning/status-pill";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { useDebounce } from "@/hooks/use-debounce";
import { useCoupons, useDeleteCoupon, useStopAdvertisingCoupon, useToggleCouponStatus } from "@/features/coupons/hooks";
import { AdvertiseCouponDialog } from "@/features/coupons/components/advertise-coupon-dialog";
import { GenerateCouponsDialog } from "@/features/coupons/components/generate-coupons-dialog";
import { CouponFormDialog } from "@/features/coupons/components/coupon-form-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "sonner";
import type { Coupon } from "@/features/coupons/types";
import { useAdminPlans } from "@/features/plans/plans.api";

const formatDate = (date: string) => new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
/** "24 Nov 26": compact, for the table; the hover shows the full date and time. */
const formatShortDate = (date: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" });
const formatTime = (date: string) => new Date(date).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const amountLabel = (amount: string) => `${Number(amount).toLocaleString()} in coupon currency`;
const amountShort = (amount: string) => Number(amount).toLocaleString();

const AUDIENCE_LABEL: Record<string, string> = { PUBLIC: "Public site", INTERNAL: "Signed-in members" };
/** "Public", "Members" or "Everyone". */
const audienceShort = (audiences: string[] = ["PUBLIC", "INTERNAL"]) => (audiences.length > 1 ? "All" : audiences[0] === "PUBLIC" ? "Public" : "Members");
/** "US", "US, IN", "IN +2" or "Global". */
const countriesShort = (markets?: string[] | null) => {
    if (!markets?.length) return "Global";
    // Always in the site's country order, whatever order they were picked in.
    const ordered = MARKETS.map((market) => market.code).filter((code) => markets.includes(code));
    return ordered.length <= 2 ? ordered.join(", ") : `${ordered[0]} +${ordered.length - 1}`;
};
const countriesFull = (markets?: string[] | null) => (!markets?.length ? "Every country" : MARKETS.filter((market) => markets.includes(market.code)).map((market) => `${market.flag} ${market.name}`).join(", "));

/**
 * A one-line summary pill; hovering or focusing it shows the full details in the
 * site's white speech-bubble tooltip. Screen readers get the details inline.
 */
function SummaryPill({ label, details, tone = "neutral", dot, testId }: { label: string; details: React.ReactNode; tone?: "neutral" | "ok" | "risk"; dot?: "on" | "off"; testId?: string }) {
    const tones = {
        neutral: "border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] text-[var(--ls-ink)]",
        ok: "border-emerald-600/25 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300",
        risk: "border-destructive/30 bg-destructive/10 text-destructive",
    } as const;
    return (
        <InfoTooltip content={<div className="space-y-1 text-left text-xs leading-relaxed">{details}</div>} side="top">
            <button type="button" data-testid={testId} className={`inline-flex max-w-[11rem] items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ls-accent)] ${tones[tone]}`}>
                {dot && <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot === "on" ? "bg-emerald-500" : "bg-[var(--ls-ink-quiet)]/60"}`} />}
                <span className="truncate">{label}</span>
                <span className="sr-only">. {details}</span>
            </button>
        </InfoTooltip>
    );
}

export default function AdminCouponsPage() {
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 500);
    const [statusFilter, setStatusFilter] = useState<string>("active");
    const [page, setPage] = useState(1);
    const [generateOpen, setGenerateOpen] = useState(false);
    const [now, setNow] = useState(() => Date.now());
    const adminPlans = useAdminPlans();
    const activePlanCount = (adminPlans.data?.data ?? []).filter((plan) => plan.isActive).length;
    const [timeZone, setTimeZone] = useState("");
    useEffect(() => { setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone); }, []);
    useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
    const [formOpen, setFormOpen] = useState(false);
    const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

    const { data, isLoading, isFetching, isError, refetch } = useCoupons({
        search: debouncedSearch || undefined,
        isActive: statusFilter === "all" ? undefined : statusFilter === "active",
        page,
        limit: 20,
    });
    const toggleStatus = useToggleCouponStatus();
    const stopAdvertising = useStopAdvertisingCoupon();
    const [advertising, setAdvertising] = useState<Coupon | null>(null);
    const deleteCoupon = useDeleteCoupon();

    const coupons = data?.data || [];
    const pagination = data?.pagination;

    const handleEdit = (coupon: Coupon) => {
        setEditingCoupon(coupon);
        setFormOpen(true);
    };
    const handleCreate = () => {
        setEditingCoupon(null);
        setFormOpen(true);
    };
    const [deleting, setDeleting] = useState<Coupon | null>(null);
    const handleDelete = (coupon: Coupon) => setDeleting(coupon);

    const copyCode = async (code: string) => {
        try { await navigator.clipboard.writeText(code); toast.success("Coupon code copied"); }
        catch { toast.error("Could not copy. Select the coupon code to copy it manually."); }
    };

    const columns: OpsColumn<Coupon>[] = [
        {
            key: "code", header: "Coupon code", primary: true, nowrap: true,
            cell: coupon => (
                <InfoTooltip content={<span><span className="font-mono font-semibold">{coupon.couponCode}</span><br />Click to copy the code</span>} side="top">
                    <button type="button" onClick={() => void copyCode(coupon.couponCode)} aria-label={`Copy ${coupon.couponCode}`} className="inline-flex max-w-[10.5rem] items-center gap-1.5 rounded-md font-mono text-[13px] font-semibold tracking-wide text-[var(--ls-ink)] outline-none hover:text-[var(--ls-accent-ink)] focus-visible:ring-2 focus-visible:ring-[var(--ls-accent)]">
                        <span className="truncate">{coupon.couponCode}</span>
                        <Copy className="h-3 w-3 shrink-0 opacity-50" aria-hidden="true" />
                    </button>
                </InfoTooltip>
            ),
        },
        {
            key: "status", header: "Status", badge: true, nowrap: true,
            cell: coupon => {
                // Expired when the end date has passed or every use is taken (the server applies the same rule).
                const ended = new Date(coupon.validTill).getTime() <= now;
                const expired = ended || !!coupon.usedUp;
                const future = new Date(coupon.validFrom).getTime() > now;
                const label = expired ? "Expired" : !coupon.isScheduled ? "Inactive" : future ? "Scheduled" : "Active";
                const pill = <StatusPill tone={expired ? "risk" : !coupon.isScheduled ? "neutral" : future ? "warn" : "ok"}>{label}</StatusPill>;
                return expired ? (
                    <InfoTooltip content={ended ? "End date passed" : "All uses taken"} side="top">
                        <button type="button" className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--ls-accent)]">{pill}<span className="sr-only">: {ended ? "End date passed" : "All uses taken"}</span></button>
                    </InfoTooltip>
                ) : pill;
            },
        },
        {
            key: "discount", header: "Discount", nowrap: true,
            cell: coupon => (
                <InfoTooltip side="top" content={<div className="space-y-1 text-xs">
                    <p className="font-semibold">{coupon.discountType === "PERCENTAGE" ? `${Number(coupon.discountValue)}% off` : amountLabel(coupon.discountValue)}</p>
                    <p>{coupon.maxDiscountAmount ? `Cap: ${amountLabel(coupon.maxDiscountAmount)}` : "No discount cap"}</p>
                    {coupon.minPurchaseAmount && <p>Minimum purchase: {amountLabel(coupon.minPurchaseAmount)}</p>}
                </div>}>
                    <span className="block text-left leading-snug" tabIndex={0}>
                        <span className="block font-semibold text-[var(--ls-ink)]">{coupon.discountType === "PERCENTAGE" ? `${Number(coupon.discountValue)}% off` : `${amountShort(coupon.discountValue)} off`}</span>
                        <span className="block text-xs">{coupon.maxDiscountAmount ? `Cap ${amountShort(coupon.maxDiscountAmount)}` : "No cap"}</span>
                        {coupon.minPurchaseAmount && <span className="block text-xs">Min {amountShort(coupon.minPurchaseAmount)}</span>}
                    </span>
                </InfoTooltip>
            ),
        },
        {
            key: "valid", header: "Validity", nowrap: true,
            cell: coupon => (
                <InfoTooltip side="top" content={<div className="space-y-1 text-xs tabular-nums">
                    <p>From {formatDate(coupon.validFrom)}, {formatTime(coupon.validFrom)}</p>
                    <p>Until {formatDate(coupon.validTill)}, {formatTime(coupon.validTill)}</p>
                </div>}>
                    <span className="block text-left text-xs leading-snug tabular-nums" tabIndex={0}>
                        <span className="block text-[var(--ls-ink)]">{formatShortDate(coupon.validFrom)}</span>
                        <span className="block"><span aria-hidden="true">→ </span><span className="sr-only">to </span>{formatShortDate(coupon.validTill)}</span>
                    </span>
                </InfoTooltip>
            ),
        },
        {
            key: "usage", header: "Uses", nowrap: true,
            cell: coupon => (
                <div className="inline-block w-16 space-y-1 text-left align-middle leading-snug">
                    <div className="tabular-nums"><span className="font-medium text-[var(--ls-ink)]">{coupon.usageCount}</span><span className="text-xs">{coupon.usageLimit ? ` / ${coupon.usageLimit}` : " · no limit"}</span></div>
                    {coupon.usageLimit && <div className="h-1 overflow-hidden rounded-full bg-[var(--ls-divider)]" aria-hidden="true"><div className="h-full rounded-full bg-[var(--ls-accent-ink)]" style={{ width: `${Math.min(100, coupon.usageCount / coupon.usageLimit * 100)}%` }} /></div>}
                    <div className="text-xs">{coupon.usageLimitPerUser} per user</div>
                </div>
            ),
        },
        {
            key: "website", header: "Website", nowrap: true,
            cell: coupon => {
                const until = coupon.advertisedUntil ? new Date(coupon.advertisedUntil).getTime() : 0;
                const live = until > now && coupon.isScheduled && new Date(coupon.validTill).getTime() > now && !coupon.usedUp;
                const state = !coupon.advertisedUntil ? "Not advertised" : live ? "On the website" : until <= now ? "Advert ended" : coupon.usedUp || new Date(coupon.validTill).getTime() <= now ? "Hidden: coupon expired" : "Waiting to go live";
                const audiences = coupon.audiences ?? ["PUBLIC", "INTERNAL"];
                return (
                    <SummaryPill
                        testId="coupon-website-pill"
                        tone={live ? "ok" : "neutral"}
                        dot={live ? "on" : "off"}
                        label={`${audienceShort(audiences)} • ${countriesShort(coupon.markets)}`}
                        details={<>
                            <p className="font-semibold">{state}</p>
                            <p>For: {audiences.map((audience) => AUDIENCE_LABEL[audience] ?? audience).join(" and ")}</p>
                            <p data-testid="coupon-countries-cell">Countries: {countriesFull(coupon.markets)}</p>
                            {coupon.advertisedUntil && <p>Plan pop-up: {coupon.plans?.length ? coupon.plans.map((plan) => plan.name).join(", ") : "not shown"} · until {formatDate(coupon.advertisedUntil)}</p>}
                        </>}
                    />
                );
            },
        },
        {
            key: "applies", header: "Applies to", nowrap: true,
            cell: coupon => {
                const plans = coupon.targetPlans?.length ? coupon.targetPlans : coupon.plans ?? [];
                const label = !plans.length ? "No plan" : plans.length === 1 ? plans[0].name : plans.length >= activePlanCount && activePlanCount > 1 ? "All plans" : `${plans.length} Plans`;
                return (
                    <SummaryPill
                        testId="coupon-plans-pill"
                        tone={plans.length ? "neutral" : "risk"}
                        label={label}
                        details={plans.length ? <><p className="font-semibold">Plan checkout only</p>{plans.map((plan) => <p key={plan.planId}>{plan.name}</p>)}</> : <p>No plan chosen yet. Edit the coupon to choose its plans.</p>}
                    />
                );
            },
        },
    ];

    return (
        <LearningSurface width="wide">
            <LearningPageHeader
                title="Coupon management"
                description="Manage offers, availability windows and redemption limits in one place."
                actions={
                    <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setGenerateOpen(true)}><Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />Generate coupons</Button>
                    <Button onClick={handleCreate}>
                        <Plus aria-hidden="true" className="mr-2 h-4 w-4" />
                        Create coupon
                    </Button></div>
                }
            />

            <div className="space-y-4">
                <Panel className="p-4">
                    <div className="flex flex-wrap items-end gap-3">
                        <div className="min-w-52 flex-1 space-y-1.5">
                            <label htmlFor="coupon-search" className="text-xs font-medium text-[var(--ls-ink-quiet)]">Search coupons</label>
                            <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ls-ink-quiet)]" />
                                <Input id="coupon-search" placeholder="Search by code…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className="h-10 pl-9" />
                            </div>
                        </div>
                        <div className="w-full space-y-1.5 sm:w-52">
                            <label className="text-xs font-medium text-[var(--ls-ink-quiet)]" htmlFor="coupon-status">Availability</label>
                            <Select value={statusFilter} onValueChange={value => { setStatusFilter(value); setPage(1); }}>
                                <SelectTrigger id="coupon-status" className="h-10"><SelectValue /></SelectTrigger>
                                <SelectContent><SelectItem value="active">Active coupons</SelectItem><SelectItem value="inactive">Not active</SelectItem><SelectItem value="all">All coupons</SelectItem></SelectContent>
                            </Select>
                        </div>
                        <Button variant="outline" size="icon" className="h-10 w-10" title="Refresh coupons" aria-label="Refresh coupons" disabled={isFetching} onClick={() => void refetch()}><RefreshCw aria-hidden="true" className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /></Button>
                    </div>
                </Panel>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <ResultCount isLoading={isLoading} isError={isError} total={pagination?.total} shown={coupons.length} noun="coupon" />
                    <p className="text-xs text-[var(--ls-ink-quiet)]">Dates in your local time · {timeZone || "Local time"}</p>
                </div>

                {isError ? <Panel className="p-6"><p className="font-medium">Coupons could not be loaded</p><p className="mt-1 text-sm text-[var(--ls-ink-quiet)]">Try refreshing to load the latest data.</p><Button className="mt-4" variant="outline" onClick={() => void refetch()}>Try again</Button></Panel> : isLoading ? (
                    <DataTableSkeleton columnCount={8} rowCount={10} />
                ) : coupons.length === 0 ? (
                    <Panel>
                        <EmptyState
                            title="No coupons found"
                            description={search ? "Try another code or clear your search." : statusFilter === "active" ? "No coupons are active right now. Choose All coupons to review inactive or scheduled offers." : "Generate a batch of inactive coupons or create an individual offer."}
                            icon={<Tag className="h-12 w-12" />}
                        />
                    </Panel>
                ) : (
                    <OpsList
                        caption={`Discount coupons, page ${pagination?.page ?? 1} of ${pagination?.totalPages ?? 1}`}
                        columns={columns}
                        fit
                        rows={coupons}
                        getRowKey={(coupon) => coupon.couponId}
                        isFetching={isFetching}
                        breakpoint="xl"
                        renderActions={(coupon) => (
                            <div className="flex items-center gap-1"><Button variant="outline" size="icon" className="h-8 w-8" aria-label="Edit" onClick={() => handleEdit(coupon)}><Pencil className="h-3.5 w-3.5" aria-hidden="true" /></Button><DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                        <MoreHorizontal aria-hidden="true" className="h-4 w-4" />
                                        <span className="sr-only">
                                            Actions for {coupon.couponCode}
                                        </span>
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => handleEdit(coupon)}>
                                        <Pencil aria-hidden="true" className="mr-2 h-4 w-4" />
                                        Edit
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() =>
                                            toggleStatus.mutate({
                                                couponId: coupon.couponId,
                                                activate: !coupon.isScheduled,
                                            })
                                        }
                                    >
                                        {coupon.isScheduled ? (
                                            <>
                                                <PowerOff
                                                    aria-hidden="true"
                                                    className="mr-2 h-4 w-4"
                                                />
                                                Deactivate
                                            </>
                                        ) : (
                                            <>
                                                <Power aria-hidden="true" className="mr-2 h-4 w-4" />
                                                Enable schedule
                                            </>
                                        )}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => setAdvertising(coupon)}>
                                        <Megaphone aria-hidden="true" className="mr-2 h-4 w-4" />
                                        {coupon.advertisedUntil ? "Change advertising" : "Advertise on website"}
                                    </DropdownMenuItem>
                                    {coupon.advertisedUntil ? (
                                        <DropdownMenuItem onClick={() => stopAdvertising.mutate(coupon.couponId)}>
                                            <XCircle aria-hidden="true" className="mr-2 h-4 w-4" />
                                            Stop advertising
                                        </DropdownMenuItem>
                                    ) : null}
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        className="text-destructive"
                                        onClick={() => handleDelete(coupon)}
                                    >
                                        <Trash2 aria-hidden="true" className="mr-2 h-4 w-4" />
                                        Delete
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu></div>
                        )}
                        footer={
                            pagination ? (
                                <OpsPager
                                    currentPage={pagination.page}
                                    totalPages={pagination.totalPages}
                                    onPageChange={setPage}
                                    disabled={isFetching}
                                />
                            ) : null
                        }
                    />
                )}
            </div>

            <GenerateCouponsDialog open={generateOpen} onOpenChange={setGenerateOpen} onGenerated={() => { setPage(1); setSearch(""); setStatusFilter("inactive"); }} />
            <CouponFormDialog open={formOpen} onOpenChange={setFormOpen} coupon={editingCoupon} />
            <ConfirmDialog
                open={deleting !== null}
                onOpenChange={(open) => { if (!open) setDeleting(null); }}
                title="Delete coupon?"
                description={deleting ? `Delete coupon "${deleting.couponCode}"? This action cannot be undone.` : ""}
                confirmText="Delete coupon"
                variant="destructive"
                onConfirm={() => { if (deleting) deleteCoupon.mutate(deleting.couponId); }}
            />
            <AdvertiseCouponDialog coupon={advertising} open={!!advertising} onOpenChange={(open) => { if (!open) setAdvertising(null); }} />
        </LearningSurface>
    );
}
