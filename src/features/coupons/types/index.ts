export type CouponAudience = 'PUBLIC' | 'INTERNAL';
export type DiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT';
export interface Coupon {
    couponId: string;
    couponCode: string;
    audiences?: CouponAudience[];
    /** Countries (market codes) it can be used in; null or empty = every country. */
    markets?: string[] | null;
    discountType: DiscountType;
    discountValue: string;
    maxDiscountAmount: string | null;
    minPurchaseAmount: string | null;
    validFrom: string;
    validTill: string;
    usageLimit: number | null;
    usageLimitPerUser: number;
    isActive: boolean;
    isScheduled: boolean;
    generationBatchId?: string | null;
    /** Uses that count: paid, or held by a checkout still in progress (released holds never count). */
    usageCount: number;
    /** Every use is taken: the coupon has expired even before its end date. */
    usedUp?: boolean;
    /** Shown on the website until this time; null when not advertised. */
    advertisedUntil?: string | null;
    /** Plans the coupon is advertised on (audience-specific offers per plan). */
    plans?: Array<{ planId: string; name: string }>;
    /** Plans the coupon works for. Coupons are for plans only. */
    targetPlans?: Array<{ planId: string; name: string }>;
    categories: Array<{
        categoryId: string;
        name: string;
        slug?: string;
    }>;
    courses: Array<{
        courseId: string;
        title: string;
    }>;
    createdAt: string;
    updatedAt?: string;
}
export interface CouponsResponse {
    data: Coupon[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
export interface CreateCouponDto {
    couponCode: string;
    audiences?: CouponAudience[];
    /** Countries it can be used in; null = every country. */
    markets?: string[] | null;
    discountType: DiscountType;
    discountValue: number;
    maxDiscountAmount?: number;
    minPurchaseAmount?: number;
    validFrom: string;
    validTill: string;
    usageLimit?: number;
    usageLimitPerUser?: number;
    categoryIds?: string[];
    courseIds?: string[];
    /** Plans the coupon works for (at least one). */
    planIds?: string[];
    isActive?: boolean;
}
export interface UpdateCouponDto extends Partial<CreateCouponDto> {
}
export interface CouponValidationResult {
    valid: boolean;
    couponId?: string;
    couponCode: string;
    discountType?: string;
    discountValue?: string;
    originalAmount?: string;
    discountAmount?: string;
    finalAmount?: string;
    reason?: string;
    message: string;
}
export interface BulkCouponItemResult {
    cartItemId: string;
    itemType: 'COURSE' | 'SECTION';
    courseId?: string | null;
    sectionId?: string | null;
    currency: string;
    originalAmount: string;
    discountAmount: string;
    finalAmount: string;
    valid: boolean;
    reason?: string;
    message: string;
}
export interface BulkCouponValidationResult {
    /** When the coupon ends (ISO time): the cart re-checks at that moment. */
    endsAt?: string;
    discountType?: string;
    discountValue?: string;
    valid: boolean;
    couponCode: string;
    couponId?: string;
    appliedCount: number;
    totalItems: number;
    totals: {
        originalAmount: string;
        discountAmount: string;
        finalAmount: string;
        currency: string;
    };
    items: BulkCouponItemResult[];
    message: string;
}
export interface CouponFilters {
    search?: string;
    isActive?: boolean;
    page?: number;
    limit?: number;
}

export interface GenerateCouponsDto {
    quantity: number;
    discountPercent: number;
    validFrom: string;
    validTill: string;
    usageLimit?: number;
    usageLimitPerUser?: number;
    requestId: string;
    planIds: string[];
    /** Countries these coupons can be used in; null = every country. */
    markets?: string[] | null;
}
