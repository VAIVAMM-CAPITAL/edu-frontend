import type { GenerateCouponsDto } from "../types";
import { apiClient } from '@/lib/api/client';
import type { Coupon, CouponsResponse, CreateCouponDto, UpdateCouponDto, CouponFilters, CouponValidationResult, BulkCouponValidationResult, } from '../types';
/** Which coupon holds a plan's offer; `onShow` is false once that offer has ended, is used up or is off. */
export interface CouponPlanLink { planId: string; couponId: string; couponCode: string; audiences: string[]; markets: string[] | null; advertisedUntil: string | null; onShow: boolean }

export const couponsApi = {
    generate: async (dto: GenerateCouponsDto) => (await apiClient.post<{ generated: number; reused: boolean }>("/admin/coupons/generate", dto)).data,
    getAll: async (filters?: CouponFilters): Promise<CouponsResponse> => {
        const params = new URLSearchParams();
        if (filters?.search)
            params.set('search', filters.search);
        if (filters?.isActive !== undefined)
            params.set('isActive', String(filters.isActive));
        if (filters?.page)
            params.set('page', String(filters.page));
        if (filters?.limit)
            params.set('limit', String(filters.limit));
        const queryString = params.toString();
        const url = queryString ? `/admin/coupons?${queryString}` : '/admin/coupons';
        const { data } = await apiClient.get<CouponsResponse>(url);
        return data;
    },
    getById: async (couponId: string): Promise<Coupon> => {
        const { data } = await apiClient.get<Coupon>(`/admin/coupons/${couponId}`);
        return data;
    },
    create: async (dto: CreateCouponDto): Promise<Coupon> => {
        const { data } = await apiClient.post<Coupon>('/admin/coupons', dto);
        return data;
    },
    update: async (couponId: string, dto: UpdateCouponDto): Promise<Coupon> => {
        const { data } = await apiClient.put<Coupon>(`/admin/coupons/${couponId}`, dto);
        return data;
    },
    activate: async (couponId: string): Promise<{
        couponId: string;
        isActive: boolean;
    }> => {
        const { data } = await apiClient.patch<{
            couponId: string;
            isActive: boolean;
        }>(`/admin/coupons/${couponId}/activate`);
        return data;
    },
    deactivate: async (couponId: string): Promise<{
        couponId: string;
        isActive: boolean;
    }> => {
        const { data } = await apiClient.patch<{
            couponId: string;
            isActive: boolean;
        }>(`/admin/coupons/${couponId}/deactivate`);
        return data;
    },
    /** Show on the website for `days` days; with plans, the coupon is for those plans' checkout. */
    /** Coupon advertising links for each plan. */
    planLinks: async (): Promise<CouponPlanLink[]> => {
        const { data } = await apiClient.get<CouponPlanLink[]>('/admin/coupons/plan-links');
        return data;
    },
    advertise: async (couponId: string, input: { days: number; planIds: string[] }): Promise<Coupon & { endsEarly?: boolean }> => {
        const { data } = await apiClient.patch<Coupon & { endsEarly?: boolean }>(`/admin/coupons/${couponId}/advertise`, input);
        return data;
    },
    stopAdvertising: async (couponId: string): Promise<Coupon> => {
        const { data } = await apiClient.delete<Coupon>(`/admin/coupons/${couponId}/advertise`);
        return data;
    },
    delete: async (couponId: string): Promise<{
        couponId: string;
        isDeleted: boolean;
    }> => {
        const { data } = await apiClient.delete<{
            couponId: string;
            isDeleted: boolean;
        }>(`/admin/coupons/${couponId}`);
        return data;
    },
    validate: async (payload: {
        couponCode: string;
        courseId: string;
        sectionId?: string;
        itemType: 'COURSE' | 'SECTION';
    }): Promise<CouponValidationResult> => {
        const { data } = await apiClient.post<CouponValidationResult>('/coupons/validate', payload);
        return data;
    },
    validateBulk: async (payload: {
        couponCode: string;
        cartItemIds: string[];
    }): Promise<BulkCouponValidationResult> => {
        const { data } = await apiClient.post<BulkCouponValidationResult>('/coupons/validate-bulk', payload);
        return data;
    },
};
