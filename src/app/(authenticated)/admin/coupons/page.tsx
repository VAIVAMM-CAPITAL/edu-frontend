"use client";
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
import { useDebounce } from "@/hooks/use-debounce";
import { useCoupons, useDeleteCoupon, useStopAdvertisingCoupon, useToggleCouponStatus } from "@/features/coupons/hooks";
import { AdvertiseCouponDialog } from "@/features/coupons/components/advertise-coupon-dialog";
import { GenerateCouponsDialog } from "@/features/coupons/components/generate-coupons-dialog";
import { CouponFormDialog } from "@/features/coupons/components/coupon-form-dialog";
import { toast } from "sonner";
import type { Coupon } from "@/features/coupons/types";

const formatDate = (date: string) => new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const formatTime = (date: string) => new Date(date).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const amountLabel = (amount: string) => `${Number(amount).toLocaleString()} in coupon currency`;

export default function AdminCouponsPage() {
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 500);
    const [statusFilter, setStatusFilter] = useState<string>("active");
    const [page, setPage] = useState(1);
    const [generateOpen, setGenerateOpen] = useState(false);
    const [now, setNow] = useState(() => Date.now());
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
    const handleDelete = (coupon: Coupon) => {
        if (confirm(`Delete coupon "${coupon.couponCode}"? This action cannot be undone.`)) {
            deleteCoupon.mutate(coupon.couponId);
        }
    };

    const copyCode = async (code: string) => {
        try { await navigator.clipboard.writeText(code); toast.success("Coupon code copied"); }
        catch { toast.error("Could not copy. Select the coupon code to copy it manually."); }
    };

    const columns: OpsColumn<Coupon>[] = [
        {
            key: "code", header: "Coupon code", primary: true,
            cell: coupon => <span className="inline-flex items-center gap-1.5">
                <span className="select-all font-mono text-sm font-semibold tracking-wide">{coupon.couponCode}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" title={`Copy ${coupon.couponCode}`} aria-label={`Copy ${coupon.couponCode}`} onClick={() => void copyCode(coupon.couponCode)}><Copy className="h-3.5 w-3.5" aria-hidden="true" /></Button>
            </span>,
        },
        {
            key: "status", header: "Status", badge: true,
            cell: coupon => {
                // Expired when the end date has passed or every use is taken (the server applies the same rule).
                const ended = new Date(coupon.validTill).getTime() <= now;
                const expired = ended || !!coupon.usedUp;
                const future = new Date(coupon.validFrom).getTime() > now;
                return <div className="space-y-1">
                    <StatusPill tone={expired ? "risk" : !coupon.isScheduled ? "neutral" : future ? "warn" : "ok"}>
                        {expired ? "Expired" : !coupon.isScheduled ? "Inactive" : future ? "Scheduled" : "Active"}
                    </StatusPill>
                    {expired ? <div className="text-xs">{ended ? "End date passed" : "All uses taken"}</div> : null}
                </div>;
            },
        },
        {
            key: "discount", header: "Discount",
            cell: coupon => <div className="space-y-1 whitespace-normal">
                <div className="font-semibold text-[var(--ls-ink)]">{coupon.discountType === "PERCENTAGE" ? `${Number(coupon.discountValue)}% off` : amountLabel(coupon.discountValue)}</div>
                <div className="text-xs leading-relaxed">{coupon.maxDiscountAmount ? `Cap: ${amountLabel(coupon.maxDiscountAmount)}` : "No discount cap"}</div>
                {coupon.minPurchaseAmount && <div className="text-xs leading-relaxed">Minimum: {amountLabel(coupon.minPurchaseAmount)}</div>}
            </div>,
        },
        {
            key: "valid", header: "Validity",
            cell: coupon => <div className="space-y-1 whitespace-normal text-xs leading-relaxed tabular-nums">
                <div><span className="mr-2 inline-block w-7 text-[var(--ls-ink-quiet)]">From</span><span className="text-[var(--ls-ink)]">{formatDate(coupon.validFrom)}</span><span className="ml-2">{formatTime(coupon.validFrom)}</span></div>
                <div><span className="mr-2 inline-block w-7 text-[var(--ls-ink-quiet)]">Until</span><span className="text-[var(--ls-ink)]">{formatDate(coupon.validTill)}</span><span className="ml-2">{formatTime(coupon.validTill)}</span></div>
            </div>,
        },
        {
            key: "usage", header: "Redemptions",
            cell: coupon => <div className="min-w-24 space-y-1.5 whitespace-normal">
                <div className="tabular-nums"><span className="font-medium text-[var(--ls-ink)]">{coupon.usageCount}</span><span className="text-xs">{coupon.usageLimit ? ` / ${coupon.usageLimit} used` : " used · no total limit"}</span></div>
                {coupon.usageLimit && <div className="h-1 overflow-hidden rounded-full bg-[var(--ls-divider)]" aria-hidden="true"><div className="h-full rounded-full bg-[var(--ls-accent-ink)]" style={{ width: `${Math.min(100, coupon.usageCount / coupon.usageLimit * 100)}%` }} /></div>}
                <div className="text-xs">{coupon.usageLimitPerUser} per user</div>
            </div>,
        },
        {
            key: "website", header: "Website",
            cell: coupon => {
                const until = coupon.advertisedUntil ? new Date(coupon.advertisedUntil).getTime() : 0;
                const live = until > now && coupon.isScheduled && new Date(coupon.validTill).getTime() > now && !coupon.usedUp;
                if (!coupon.advertisedUntil) return <span className="text-xs">Not advertised</span>;
                return <div className="space-y-1 whitespace-normal text-xs leading-relaxed">
                    <StatusPill tone={live ? "ok" : "neutral"}>{live ? "On the website" : until <= now ? "Advert ended" : coupon.usedUp || new Date(coupon.validTill).getTime() <= now ? "Hidden: coupon expired" : "Waiting to go live"}</StatusPill>
                    <div>{(coupon.audiences ?? ["PUBLIC", "INTERNAL"]).map((audience) => audience === "PUBLIC" ? "Public site" : "Internal users").join(" · ")}</div>
                    <div>{coupon.plans?.length ? `Plans pop-up: ${coupon.plans.map((plan) => plan.name).join(", ")}` : "Not shown"} · until {formatDate(coupon.advertisedUntil)}</div>
                </div>;
            },
        },
        {
            key: "applies", header: "Applies to",
            cell: coupon => {
                const plans = coupon.targetPlans?.length ? coupon.targetPlans : coupon.plans ?? [];
                return <div className="max-w-56 space-y-1 whitespace-normal text-xs leading-relaxed">
                    {plans.length ? <><div className="font-medium text-[var(--ls-ink)]">{plans.map((plan) => plan.name).join(", ")}</div><div>Plan checkout only</div></> : <><div className="font-medium text-destructive">No plan</div><div>Edit to choose its plans</div></>}
                </div>;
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
                        rows={coupons}
                        getRowKey={(coupon) => coupon.couponId}
                        isFetching={isFetching}
                        breakpoint="lg"
                        renderActions={(coupon) => (
                            <div className="flex items-center gap-1"><Button variant="outline" size="sm" onClick={() => handleEdit(coupon)}><Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Edit</Button><DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="sm">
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
            <AdvertiseCouponDialog coupon={advertising} open={!!advertising} onOpenChange={(open) => { if (!open) setAdvertising(null); }} />
        </LearningSurface>
    );
}
