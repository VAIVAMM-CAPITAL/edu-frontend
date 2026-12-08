"use client";
import type { GstBreakdown } from "@/lib/gst";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosGet, axiosPost, apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";
import type { PaymentResponse } from "@/features/payments/types";

/** An advertised coupon as the website shows it (plan pop-up, module badge). */
export interface CouponOffer {
    couponCode: string;
    discountType: "PERCENTAGE" | "FIXED_AMOUNT";
    discountValue: string;
    /** Saving on this item, in its currency. */
    discountAmount: string;
    /** Price after the saving. */
    finalAmount: string;
    currency: string;
    /** When the offer stops being shown. */
    endsAt: string;
}

export interface PlanModule {
    courseId: string;
    title: string;
    /** Videos of this module the plan includes. */
    videoCount: number;
    /** All videos in the module; more than videoCount when the plan includes only some submodules. */
    totalVideos?: number;
    /** False when the plan includes only some of the module's submodules. */
    complete?: boolean;
    /** Published submodules included in this plan. */
    sectionIds?: string[];
    alreadyOwnedVideos?: number;
}

/** "22 videos", or "8 of 22 videos" when the plan includes only part of the module. */
export function planModuleVideos(module: PlanModule) {
    return module.complete === false && module.totalVideos && module.totalVideos > module.videoCount
        ? `${module.videoCount} of ${module.totalVideos} videos`
        : `${module.videoCount} videos`;
}

/** A membership plan priced for the visitor's country. */
export interface Plan {
    planId: string;
    slug: string;
    name: string;
    tier: number;
    tagline: string | null;
    features: string[];
    includesAllModules: boolean;
    /** Null when the plan is not on sale in the visitor's country. */
    price: string | null;
    compareAtPrice: string | null;
    upgradeCredit?: string;
    amountDue?: string | null;
    lifetimeAccess?: boolean;
    currency: string;
    purchasable: boolean;
    modules: PlanModule[];
    videoCount: number;
    /** The signed-in learner's current plan. */
    owned: boolean;
    /** False when the learner already has this plan or a higher one. */
    canBuy: boolean;
    /** The audience-eligible advertised coupon for this plan. */
    offer?: CouponOffer | null;
}

export interface PlansResponse {
    market: string;
    currency: string;
    currentPlan: { planId: string; name: string; tier: number } | null;
    data: Plan[];
}

/** A module the learner has not paid for. */
export interface ModuleSuggestion {
    courseId: string;
    title: string;
    videoCount: number;
    videos: { title: string; duration: number | null }[];
    price: string | null;
    compareAtPrice: string | null;
    currency: string;
    purchasable: boolean;
    /** The cheapest higher plan that includes this module. */
    includedIn: { planId: string; name: string } | null;
}

export interface SuggestionsResponse {
    /** True on a plan that includes every module: nothing to suggest. */
    allAccess: boolean;
    suggestedUpgrade?: Plan | null;
    data: ModuleSuggestion[];
}

export interface PlanMember {
    userId: string;
    planId: string;
    since: string;
    paymentId: string | null;
    publicId: string | null;
    email: string;
    firstName: string | null;
    lastName: string | null;
    amount: string | null;
    currency: string | null;
    upgradedFromPlanName: string | null;
    upgradeCredit: string | null;
}

export interface AdminPlan {
    planId: string;
    slug: string;
    name: string;
    tier: number;
    tagline: string | null;
    features: string[];
    includesAllModules: boolean;
    isActive: boolean;
    members: number;
    /** People whose current (highest) plan is this one. */
    memberList: PlanMember[];
    prices: { market: string; currency: string; amount: string | null; compareAtAmount: string | null }[];
    /** Modules the plan gives whole. */
    courseIds: string[];
    /** Every submodule the plan gives: the source of truth for its content. */
    sectionIds: string[];
    videoCount: number;
}

export interface AdminPlanSection {
    sectionId: string;
    courseId: string;
    courseTitle: string;
    title: string;
    videoCount: number;
}

export interface AdminPlansResponse {
    modules: { courseId: string; title: string; status: string }[];
    /** Every sellable submodule, for choosing what each plan gives. */
    sections: AdminPlanSection[];
    data: AdminPlan[];
}

export interface UpdatePlanInput {
    name?: string;
    tagline?: string | null;
    features?: string[];
    isActive?: boolean;
    prices?: { market: string; amount: number | null; compareAtAmount?: number | null }[];
    courseIds?: string[];
}

const useActor = () => useAuthStore((state) => (state.user ? `${state.user.id}:${state.user.country ?? "unset"}` : "anonymous"));

export const planKeys = {
    all: ["plans"] as const,
    list: (actor: string) => ["plans", "list", actor] as const,
    suggestions: (after: string | undefined, actor: string) => ["plans", "suggestions", after ?? "", actor] as const,
    admin: ["plans", "admin"] as const,
};

export function usePlans() {
    const actor = useActor();
    return useQuery({
        queryKey: planKeys.list(actor),
        refetchInterval: 60000,
        queryFn: async () => (await axiosGet<PlansResponse>("plans")).data,
        staleTime: 30000,
    });
}

export function useCommunityAccess() {
    const actor = useActor();
    const signedIn = useAuthStore(state => !!state.user);
    return useQuery({
        queryKey: ["plans", "community", actor],
        enabled: signedIn,
        queryFn: async () => (await axiosGet<{ eligible: boolean; level: "STANDARD" | "VIP" | null; url: string | null }>("plans/community")).data,
        staleTime: 0,
        refetchInterval: 60000,
        retry: false,
    });
}

/** Modules the learner has not paid for, starting after `afterCourseId`. */
export function useModuleSuggestions(afterCourseId?: string, enabled = true) {
    const actor = useActor();
    return useQuery({
        queryKey: planKeys.suggestions(afterCourseId, actor),
        queryFn: async () => (await axiosGet<SuggestionsResponse>("plans/suggestions", afterCourseId ? { after: afterCourseId } : undefined)).data,
        enabled: enabled && actor !== "anonymous",
        staleTime: 30000,
    });
}

/** Starts a plan payment; the caller passes the result to continueToPayment. */
export async function startPlanCheckout(planId: string, couponCode?: string | null) {
    const origin = window.location.origin;
    return (
        await axiosPost<PaymentResponse>(`payments/plans/${encodeURIComponent(planId)}`, {
            successUrl: `${origin}/learner/payment/success`,
            cancelUrl: `${origin}/learner/payment/failure`,
            ...(couponCode ? { couponCode } : {}),
        })
    ).data;
}

/**
 * Carries the selected plan’s offer through sign-in to its payment quote.
 */
export function planPaymentHref(planId: string, couponCode?: string | null) {
    const base = `/learner/plan-payment/${encodeURIComponent(planId)}`;
    return couponCode ? `${base}?coupon=${encodeURIComponent(couponCode)}` : base;
}

export interface PlanCouponCheck {
    valid: boolean;
    /** Relative lifetime calculated using the server clock. */
    endsInSeconds?: number;
    /** When the coupon ends: the payment page re-checks at that moment. */
    endsAt?: string;
    couponCode: string;
    discountType?: "PERCENTAGE" | "FIXED_AMOUNT";
    discountValue?: string;
    discountAmount: string;
    finalAmount: string;
    message?: string;
}

/** GET /plans/:planId/quote — what the plan payment page shows. */
export interface PlanQuote {
    plan: { planId: string; name: string; tier: number; tagline: string | null; features: string[]; includesAllModules: boolean; modules: PlanModule[]; videoCount: number };
    currentPlan: { planId: string; name: string; tier: number } | null;
    currency: string;
    price: string;
    upgradeCredit: string;
    creditedPurchases?: Array<{ paymentId: string; kind: string; title: string; amount: string }>;
    submodules?: Array<{ sectionId: string; courseId: string; moduleTitle: string; title: string; videoCount: number; alreadyOwned: boolean }>;
    amountBeforeCoupon: string;
    coupon: PlanCouponCheck | null;
    amountDue: string;
    gst?: GstBreakdown;
}

export function usePlanQuote(planId: string, couponCode: string | null) {
    const actor = useActor();
    return useQuery({
        queryKey: ["plans", "quote", planId, couponCode ?? "", actor],
        queryFn: async () => (await axiosGet<PlanQuote>(`plans/${encodeURIComponent(planId)}/quote`, couponCode ? { coupon: couponCode } : undefined)).data,
        enabled: actor !== "anonymous" && !!planId,
        // A brief network drop is retried; an answer from the server (a refused coupon, a plan off sale) is not.
        retry: (failures: number, error: unknown) => failures < 2 && !(error as { response?: unknown } | null)?.response,
        // Prices and coupons are always re-checked with the server: never shown from an old answer.
        staleTime: 0,
        refetchOnWindowFocus: "always",
        // While a coupon is applied, ask again every 30 seconds.
        refetchInterval: (data: PlanQuote | undefined) => (data?.coupon?.valid ? 30_000 : false),
    });
}

export function useAdminPlans() {
    return useQuery({ queryKey: planKeys.admin, queryFn: async () => (await axiosGet<AdminPlansResponse>("plans/admin")).data });
}

export function useUpdatePlan() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: async ({ planId, input }: { planId: string; input: UpdatePlanInput }) => (await apiClient.patch<AdminPlan>(`/plans/${encodeURIComponent(planId)}`, input)).data,
        onSuccess: () => void client.invalidateQueries({ queryKey: planKeys.all }),
    });
}

/** The next plan to suggest (lowest plan without one, else the next tier up; none on the top plan). */
export interface PlanSuggestion {
    planId: string;
    name: string;
    tier: number;
    tagline: string | null;
    currency: string;
    /** False where the plan has no price in the visitor's country yet. */
    purchasable: boolean;
    price: string | null;
    amountDue: string | null;
    upgradeCredit: string;
    includesAllModules: boolean;
    reason: "UPGRADE" | "START";
    currentPlan: { planId: string; name: string; tier: number } | null;
    ownsModules: boolean;
    newModules: PlanModule[];
    newVideoCount: number;
    highlights: string[];
    offer?: CouponOffer | null;
}

export function useNextPlanSuggestion(enabled = true) {
    const actor = useActor();
    return useQuery({
        queryKey: ["plans", "next", actor],
        refetchOnWindowFocus: "always",
        refetchInterval: 60_000,
        // Never undefined: no suggestion is null (admins, top-plan members, unexpected replies).
        queryFn: async () => (await axiosGet<{ suggestion?: PlanSuggestion | null }>("plans/suggestion")).data?.suggestion ?? null,
        enabled,
        staleTime: 60000,
    });
}

/** One of the learner's own payments (GET /payments/mine). */
export interface MyPayment {
    paymentId: string;
    status: string;
    courseId: string | null;
    courseTitle: string | null;
    itemType: "COURSE" | "SECTION" | "PLAN";
    planId: string | null;
    planName: string | null;
    upgradedFromPlanName: string | null;
    upgradeCredit: string | null;
    originalAmount: string | null;
    amount: string;
    currency: string;
    gateway: string;
    createdAt: string;
    /** GST contained in this payment (prices are GST inclusive). */
    gst?: GstBreakdown;
}

export function useMyPayments(enabled = true) {
    const actor = useActor();
    return useQuery({
        queryKey: ["payments", "mine", actor],
        queryFn: async () => (await axiosGet<MyPayment[]>("payments/mine")).data,
        enabled: enabled && actor !== "anonymous",
        staleTime: 30000,
    });
}

/** "Phantom Trader plan", "Upgraded from Phantom Trader to King's Circle", or the module title. */
export function paymentItemLabel(payment: { itemType?: string; planId?: string | null; planName?: string | null; upgradedFromPlanName?: string | null; courseTitle?: string | null }) {
    if (payment.itemType === "PLAN" || payment.planId) {
        const plan = payment.planName || payment.courseTitle?.replace(/ plan$/, "") || "Membership plan";
        return payment.upgradedFromPlanName ? `Upgraded from ${payment.upgradedFromPlanName} to ${plan}` : `${plan} plan`;
    }
    return payment.courseTitle || "Module";
}

