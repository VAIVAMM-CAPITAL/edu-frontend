"use client";
import type { CartItem } from "@/lib/api/services/cart";
import { apiErrorMessage } from "@/features/account/account.api";
import { GST_INCLUSIVE_NOTE, isGstMarket } from "@/lib/gst";
import { CouponApplied } from "@/features/coupons/components/coupon-applied";
import { formatMoney } from "@/lib/market";
import { continueToPayment, whenRedirectStalls } from "@/features/payments/continue-to-payment";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Gift, Loader2, Shield, ShoppingCart, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { SecureImage } from "@/components/ui/secure-image";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    LearningPageHeader,
    LearningSurface,
    Panel,
} from "@/components/learning/learning-surface";
import { useCart, useClearCart, useRemoveFromCart } from "@/features/cart/hooks/use-cart";
import { useCreateBulkPayment } from "@/features/payments/hooks/use-payments";
import { couponsApi } from "@/features/coupons/api";
import type { BulkCouponValidationResult } from "@/features/coupons/types";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/api/error-message";

export default function CartPage() {
    const router = useRouter();
    const { data: cartData, isLoading, isError, refetch } = useCart();
    const removeMutation = useRemoveFromCart();
    const clearMutation = useClearCart();
    const createBulkPayment = useCreateBulkPayment();

    const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
    const [isBulkCheckingOut, setIsBulkCheckingOut] = useState(false);
    const [showClearDialog, setShowClearDialog] = useState(false);
    const [couponInput, setCouponInput] = useState("");
    const [couponApplied, setCouponApplied] = useState<string | null>(null);
    const [couponEndsAt, setCouponEndsAt] = useState<string | null>(null);
    const [bulkDiscountAmount, setBulkDiscountAmount] = useState(0);
    const [bulkCouponMeta, setBulkCouponMeta] = useState<{
        appliedCount: number;
        totalItems: number;
        discountType?: string;
        discountValue?: string;
    } | null>(null);

    const cartItems = cartData || [];
    // Only modules on sale in the buyer's country can be paid for.
    const availableItems = cartItems.filter((item) => item.purchasable !== false && item.price !== null);
    // Money is added up in whole cents so the shown total matches what the server charges.
    const cents = (amount: string | number | null | undefined) => Math.round(Number(amount || 0) * 100);
    const subtotalCents = availableItems.reduce((acc, item) => acc + cents(item.price), 0);
    const subtotal = subtotalCents / 100;
    const currency = cartItems[0]?.currency ?? "USD";
    const totalDiscount = couponApplied ? bulkDiscountAmount : 0;
    // Same floor as the server: a coupon never brings an order below 0.01.
    const total = Math.max(subtotalCents - cents(totalDiscount), 1) / 100;

    const cartRevision = JSON.stringify(cartItems.map(item => [item.cartItemId, item.price, item.currency, item.purchasable]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
    const couponRequestLock = useRef(false);
    const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
    const currentCartRevision = useRef(cartRevision);
    currentCartRevision.current = cartRevision;

    useEffect(() => {
        setCouponApplied(null);
        setBulkDiscountAmount(0);
        setBulkCouponMeta(null);
        setCouponInput("");
    }, [cartRevision]);

    async function validateCouponOnce<T>(action: () => Promise<T>): Promise<T> {
        if (couponRequestLock.current) throw new Error("A coupon is already being checked.");
        couponRequestLock.current = true;
        setIsApplyingCoupon(true);
        const revision = currentCartRevision.current;
        try {
            const result = await action();
            if (revision !== currentCartRevision.current) throw new Error("Your cart changed. Apply the coupon again.");
            return result;
        } finally {
            couponRequestLock.current = false;
            setIsApplyingCoupon(false);
        }
    }

    // A module's advertised coupon arrives as ?coupon= only from that module's
    // badge; it is applied once, automatically, when the cart has loaded.
    const searchParams = useSearchParams();
    const carriedCoupon = searchParams.get("coupon")?.trim().toUpperCase() || null;
    const autoApplied = useRef(false);
    const [autoRetry, setAutoRetry] = useState(0);
    useEffect(() => {
        if (!carriedCoupon || autoApplied.current || !cartItems.length || couponApplied || couponRequestLock.current) return;
        autoApplied.current = true;
        let cancelled = false;
        let retryTimer: number | undefined;
        void (async () => {
            try {
                const res = await validateCouponOnce(() => couponsApi.validateBulk({ couponCode: carriedCoupon, cartItemIds: cartItems.map((c) => c.cartItemId) }));
                if (cancelled) return;
                if (!res.valid) { toast.message(`Offer ${carriedCoupon} could not be applied: ${res.message}`); return; }
                setCouponApplied(res.couponCode);
                setCouponEndsAt(res.endsAt ?? null);
                setBulkDiscountAmount(Number(res.totals.discountAmount));
                setBulkCouponMeta({ discountType: res.discountType, discountValue: res.discountValue, appliedCount: res.appliedCount, totalItems: res.totalItems });
                toast.success(`Offer ${res.couponCode} applied automatically`);
            } catch {
                if (cancelled) return;
                autoApplied.current = false;
                if (autoRetry < 2) retryTimer = window.setTimeout(() => setAutoRetry(attempt => attempt + 1), 1000 * (autoRetry + 1));
                else { setCouponInput(carriedCoupon); toast.message("The offer could not be checked. Use Apply to try again."); }
            }
        })();
        return () => { cancelled = true; if (retryTimer) window.clearTimeout(retryTimer); };
    }, [carriedCoupon, cartRevision, couponApplied, autoRetry]);

    const getItemTitle = (item: CartItem) => {
        if (item.itemType === "COURSE") {
            return item.course?.title || "Module";
        }
        return item.section?.title || item.course?.title || "Submodule";
    };
    const getItemThumbnail = (item: CartItem) => {
        if (item.itemType === "COURSE") {
            return item.course?.thumbnail;
        }
        return item.thumbnail || item.course?.thumbnail;
    };

    const handleRemove = async (itemId: string) => {
        if (removingIds.has(itemId)) return;
        setRemovingIds((prev) => new Set(prev).add(itemId));
        try {
            await removeMutation.mutateAsync(itemId);
            toast.success("Item removed from cart");
        } catch {
            toast.error("Failed to remove item");
        } finally {
            setRemovingIds((prev) => {
                const next = new Set(prev);
                next.delete(itemId);
                return next;
            });
        }
    };

    const checkoutLock = useRef(false);
    /**
     * Asks the server whether the applied coupon still works for this cart.
     * Ended, used up or no longer applicable: it is removed, with the reason.
     */
    const recheckCoupon = useCallback(async (): Promise<boolean> => {
        const code = couponApplied;
        if (!code || !cartItems.length) return true;
        try {
            const res = await couponsApi.validateBulk({ couponCode: code, cartItemIds: cartItems.map((c) => c.cartItemId) });
            if (res.valid) {
                setBulkDiscountAmount(Number(res.totals.discountAmount));
                setCouponEndsAt(res.endsAt ?? null);
                return true;
            }
            setCouponApplied(null);
            setBulkDiscountAmount(0);
            setBulkCouponMeta(null);
            setCouponEndsAt(null);
            toast.error(`${code}: ${res.message} It has been removed from your order.`);
            return false;
        } catch {
            // Could not reach the server: the payment itself is checked again on the server.
            return true;
        }
    }, [couponApplied, cartItems]);

    // Re-check at the moment the applied coupon ends, and whenever the learner comes back to this tab.
    useEffect(() => {
        if (!couponApplied || !couponEndsAt) return;
        const wait = new Date(couponEndsAt).getTime() - Date.now();
        if (!(wait < 24 * 60 * 60 * 1000)) return;
        const timer = window.setTimeout(() => void recheckCoupon(), Math.max(0, wait) + 500);
        return () => window.clearTimeout(timer);
    }, [couponApplied, couponEndsAt, recheckCoupon]);
    useEffect(() => {
        if (!couponApplied) return;
        const onFocus = () => void recheckCoupon();
        window.addEventListener("focus", onFocus);
        return () => window.removeEventListener("focus", onFocus);
    }, [couponApplied, recheckCoupon]);

    const handleBulkCheckout = async () => {
        if (!cartItems.length || availableItems.length !== cartItems.length || couponRequestLock.current || checkoutLock.current) return;
        checkoutLock.current = true;
        setIsBulkCheckingOut(true);
        // Final check right before paying: never start a payment with a coupon that has just ended.
        if (couponApplied && !(await recheckCoupon())) {
            setIsBulkCheckingOut(false);
            checkoutLock.current = false;
            return;
        }
        try {
            const cartItemIds = availableItems.map((item) => item.cartItemId);
            if (cartItemIds.length === 0) {
                toast.error("None of these modules are on sale in your country.");
                setIsBulkCheckingOut(false);
                checkoutLock.current = false;
                return;
            }
            const payment = await createBulkPayment.mutateAsync({
                cartItemIds,
                couponCode: couponApplied || undefined,
                successUrl: `${window.location.origin}/learner/payment/success?bulk=true`,
                cancelUrl: `${window.location.origin}/learner/payment/failure`,
            });
            if ((await continueToPayment(payment)) === "cancelled") {
                toast.info("Payment cancelled. You have not been charged.");
                setIsBulkCheckingOut(false);
                checkoutLock.current = false;
            } else {
                // Normally the page unloads now. If the browser blocked it, free the pay button again.
                whenRedirectStalls(() => {
                    toast.error("The payment page did not open. Please try again.");
                    setIsBulkCheckingOut(false);
                    checkoutLock.current = false;
                });
            }
        } catch (error: unknown) {
            const message = apiErrorMessage(error, "Failed to initiate checkout");
            toast.error(message);
            // The server refused the coupon (it ended a moment ago): take it off the order.
            if (couponApplied && /coupon/i.test(message)) {
                setCouponApplied(null);
                setBulkDiscountAmount(0);
                setBulkCouponMeta(null);
                setCouponEndsAt(null);
            }
            setIsBulkCheckingOut(false);
            checkoutLock.current = false;
        }
    };

    if (isLoading) {
        return (
            <LearningSurface width="wide">
                <Skeleton className="mb-4 h-10 w-48" />
                <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-4">
                    <div className="space-y-4">
                        {[1, 2, 3].map((i) => (
                            <Skeleton key={i} className="h-40 w-full rounded-lg" />
                        ))}
                    </div>
                    <Skeleton className="mt-4 h-96 rounded-lg lg:mt-0" />
                </div>
            </LearningSurface>
        );
    }

    if (isError && !cartData) {
        return <LearningSurface><LearningPageHeader title="Review your order" /><Panel className="space-y-3 p-4"><p role="alert" className="font-medium">Your cart could not be loaded.</p><p className="text-sm text-[var(--ls-ink-quiet)]">Try again to see your modules and the correct cart count.</p><Button variant="outline" onClick={() => void refetch()}>Try again</Button></Panel></LearningSurface>;
    }

    if (cartItems.length === 0) {
        return (
            <LearningSurface>
                <LearningPageHeader title="Review your order" />
                <Panel>
                    <EmptyState
                        title="Your cart is empty"
                        description="Choose a module to see its curriculum and price before buying."
                        icon={<ShoppingCart className="h-12 w-12" />}
                        action={{
                            label: "Browse modules",
                            onClick: () => router.push("/learner/courses"),
                        }}
                    />
                </Panel>
            </LearningSurface>
        );
    }

    return (
        <LearningSurface width="wide">
            <LearningPageHeader
                title="Review your order"
                description={`${cartItems.length} ${cartItems.length === 1 ? "item" : "items"}`}
            />

            <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start xl:gap-4">
                {/* Order summary. Read first on narrow screens, alongside the
                    items from the large breakpoint up. */}
                <aside
                    aria-label="Order summary"
                    className="mb-4 xl:col-start-2 xl:row-start-1 xl:mb-0 xl:sticky xl:top-20"
                >
                    <Panel className="p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-base font-semibold text-[var(--ls-ink)]">
                                Order summary
                            </h2>
                        </div>

                        <dl className="mt-3 space-y-2 text-sm">
                            <div className="flex justify-between">
                                <dt className="text-[var(--ls-ink-quiet)]">Subtotal</dt>
                                <dd className="ls-nums font-medium text-[var(--ls-ink)]">
                                    {formatMoney(subtotal, currency)}
                                </dd>
                            </div>
                            {couponApplied && bulkDiscountAmount > 0 ? (
                                <div className="flex justify-between">
                                    <dt className="text-[var(--ls-ink-quiet)]">
                                        Coupon discount{bulkCouponMeta?.discountType === "PERCENTAGE" ? ` (${Number(bulkCouponMeta.discountValue)}%)` : ""}
                                    </dt>
                                    <dd className="ls-nums font-medium text-[var(--ls-ok)]">
                                        -{formatMoney(bulkDiscountAmount, currency)}
                                    </dd>
                                </div>
                            ) : null}
                            <div className="flex justify-between border-t border-[var(--ls-divider)] pt-2">
                                <dt className="font-semibold text-[var(--ls-ink)]">Total payable</dt>
                                <dd className="ls-nums text-lg font-semibold text-[var(--ls-ink)]">
                                    {formatMoney(total, currency)}
                                </dd>
                            </div>
                            {isGstMarket(currency) && (
                                <p className="text-right text-xs text-[var(--ls-ink-quiet)]">{GST_INCLUSIVE_NOTE}. GST is shown on your invoice.</p>
                            )}
                        </dl>

                        {cartItems.length > 0 ? (
                            <div className="mt-4 space-y-2 border-t border-[var(--ls-divider)] pt-3">
                                <label
                                    htmlFor="bulk-coupon"
                                    className="text-sm font-medium text-[var(--ls-ink)]"
                                >
                                    Have a coupon?
                                </label>
                                {couponApplied ? (
                                    <>
                                        <div className="space-y-2">
                                            <CouponApplied key={couponApplied} code={couponApplied} discountType={bulkCouponMeta?.discountType} discountValue={bulkCouponMeta?.discountValue} savings={bulkDiscountAmount} currency={currency} />
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => {
                                                    setCouponApplied(null);
                                                    setBulkDiscountAmount(0);
                                                    setBulkCouponMeta(null);
                                                    toast.success("Coupon removed");
                                                }}
                                            >
                                                Remove
                                            </Button>
                                        </div>
                                        {bulkCouponMeta ? (
                                            <p className="ls-nums text-xs text-[var(--ls-ink-quiet)]">
                                                Applied to {bulkCouponMeta.appliedCount} of{" "}
                                                {bulkCouponMeta.totalItems} items
                                            </p>
                                        ) : null}
                                    </>
                                ) : (
                                    <div className="flex gap-2">
                                        <Input
                                            id="bulk-coupon"
                                            placeholder="Enter coupon code"
                                            value={couponInput}
                                            onChange={(e) => setCouponInput(e.target.value)}
                                            className="text-sm"
                                            disabled={isApplyingCoupon || isBulkCheckingOut}
                                        />
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={
                                                !couponInput.trim() || isApplyingCoupon || isBulkCheckingOut
                                            }
                                            onClick={async () => {
                                                try {
                                                    const res: BulkCouponValidationResult =
                                                        await validateCouponOnce(() => couponsApi.validateBulk({
                                                            couponCode: couponInput.trim(),
                                                            cartItemIds: cartItems.map(
                                                                (c) => c.cartItemId,
                                                            ),
                                                        }));
                                                    if (!res.valid) {
                                                        toast.error(res.message);
                                                        return;
                                                    }
                                                    setCouponApplied(res.couponCode);
                setCouponEndsAt(res.endsAt ?? null);
                                                    setBulkDiscountAmount(
                                                        Number(res.totals.discountAmount),
                                                    );
                                                    setBulkCouponMeta({
                                                        discountType: res.discountType,
                                                        discountValue: res.discountValue,
                                                        appliedCount: res.appliedCount,
                                                        totalItems: res.totalItems,
                                                    });
                                                    toast.success(res.message);
                                                    setCouponInput("");
                                                } catch (e: unknown) {
                                                    const code = (e as { code?: string } | null)?.code;
                                                    const offline = code === "ECONNABORTED" || code === "ERR_NETWORK";
                                                    toast.error(offline ? "Coupon verification is unavailable. Please try again." : errorMessage(e, "Could not check this coupon. Please try again."));
                                                }
                                            }}
                                        >
                                            {isApplyingCoupon ? "Checking…" : "Apply"}
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ) : null}

                        {cartItems.length > 0 ? (
                            <Button
                                onClick={handleBulkCheckout}
                                disabled={
                                    isBulkCheckingOut ||
                                    createBulkPayment.isPending || isApplyingCoupon || availableItems.length !== cartItems.length
                                }
                                className="mt-4 h-auto min-h-11 w-full whitespace-normal py-2"
                                size="lg"
                            >
                                {isBulkCheckingOut || createBulkPayment.isPending ? (
                                    <>
                                        <Loader2
                                            aria-hidden="true"
                                            className="mr-2 h-4 w-4 animate-spin"
                                        />
                                        Processing...
                                    </>
                                ) : (
                                    <>
                                        <span className="min-w-0">Continue to payment — <span className="whitespace-nowrap">{formatMoney(total, currency)}</span></span>
                                        <ArrowRight aria-hidden="true" className="h-4 w-4" />
                                    </>
                                )}
                            </Button>
                        ) : null}


                        <ul className="mt-4 space-y-1.5 border-t border-[var(--ls-divider)] pt-3 text-xs text-[var(--ls-ink-quiet)]">
                            <li className="flex items-start gap-2">
                                <Shield aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                                Secure checkout · One-time payment
                            </li>
                            <li className="flex items-start gap-2">
                                <Gift aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                                Access after payment confirmation
                            </li>
                        </ul>

                        <Link href="/learner/courses" className="mt-4 block">
                            <Button variant="outline" className="w-full" size="sm">
                                Browse more modules
                            </Button>
                        </Link>
                    </Panel>
                </aside>

                <div className="space-y-4 xl:col-start-1 xl:row-start-1">
                    <ul className="space-y-4">
                        {cartItems.map((item) => {
                            const itemTitle = getItemTitle(item);
                            const itemThumbnail = getItemThumbnail(item);
                            const isRemoving = removingIds.has(item.cartItemId);
                            return (
                                <li
                                    key={item.cartItemId}
                                    className={cn(isRemoving && "pointer-events-none opacity-50")}
                                >
                                    <Panel className="overflow-hidden">
                                        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-4">
                                            <button
                                                type="button"
                                                className="h-32 w-full shrink-0 overflow-hidden rounded-md border border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] sm:h-24 sm:w-36"
                                                onClick={() => {
                                                    if (item.courseId) {
                                                        router.push(
                                                            `/learner/courses/${item.courseId}`,
                                                        );
                                                    }
                                                }}
                                            >
                                                {itemThumbnail ? (
                                                    <SecureImage
                                                        src={itemThumbnail}
                                                        alt=""
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <span className="flex h-full w-full items-center justify-center">
                                                        <ShoppingCart
                                                            aria-hidden="true"
                                                            className="h-8 w-8 text-[var(--ls-ink-quiet)]"
                                                        />
                                                    </span>
                                                )}
                                                <span className="sr-only">View {itemTitle}</span>
                                            </button>

                                            <div className="flex min-w-0 flex-1 flex-col gap-3">
                                                <div className="flex items-start justify-between gap-4">
                                                    <div className="min-w-0">
                                                        <h2 className="line-clamp-2 text-base font-semibold text-[var(--ls-ink)]">
                                                            {itemTitle}
                                                        </h2>
                                                        {item.itemType === "SECTION" &&
                                                        item.course?.title ? (
                                                            <p className="text-xs text-[var(--ls-ink-quiet)]">
                                                                From: {item.course.title}
                                                            </p>
                                                        ) : null}
                                                        <p className="text-sm text-[var(--ls-ink-quiet)]">
                                                            {item.itemType === "SECTION"
                                                                ? "Submodule"
                                                                : "Full module"}
                                                        </p>
                                                    </div>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8 shrink-0"
                                                        onClick={() => handleRemove(item.cartItemId)}
                                                        disabled={isRemoving}
                                                    >
                                                        <X aria-hidden="true" className="h-4 w-4" />
                                                        <span className="sr-only">
                                                            Remove {itemTitle}
                                                        </span>
                                                    </Button>
                                                </div>

                                                {item.purchasable === false || item.price === null ? (
                                                    <p className="text-sm text-[var(--ls-ink-quiet)]">
                                                        {item.unavailableReason || "Not available in your country."} Remove it to check out.
                                                    </p>
                                                ) : (
                                                    <div className="ls-nums text-lg font-semibold text-[var(--ls-ink)]">
                                                        {formatMoney(item.price, item.currency)}
                                                    </div>
                                                )}


                                            </div>
                                        </div>
                                    </Panel>
                                </li>
                            );
                        })}
                    </ul>

                    {cartItems.length > 0 ? (
                        <Button
                            variant="outline"
                            size="lg"
                            className="w-full text-[var(--ls-risk)]"
                            onClick={() => setShowClearDialog(true)}
                        >
                            <Trash2 aria-hidden="true" className="mr-2 h-4 w-4" />
                            Clear All Items
                        </Button>
                    ) : null}
                </div>
            </div>

            <Dialog open={showClearDialog} onOpenChange={setShowClearDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Clear Cart</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to clear your cart? This will remove all{" "}
                            {cartItems.length} items and cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowClearDialog(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={() => {
                                clearMutation.mutate();
                                setShowClearDialog(false);
                            }}
                        >
                            Clear Cart
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </LearningSurface>
    );
}
