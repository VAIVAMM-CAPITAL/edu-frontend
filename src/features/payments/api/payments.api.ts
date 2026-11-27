import type { GstBreakdown } from "@/lib/gst";
import { apiClient } from '@/lib/api/client';
import { CreatePaymentDto, CreateBulkPaymentDto, PaymentResponse, VerifyPaymentDto, VerifyPaymentResponse } from '../types';
export interface Payment {
    paymentId: string;
    amount: number | string;
    currency: string;
    status: string;
    gateway: string;
    createdAt: string;
    userId?: string;
    userEmail?: string | null;
    /** The buyer's Account ID, e.g. PHNTM-001. */
    userPublicId?: string | null;
    userFirstName?: string | null;
    userLastName?: string | null;
    userCountry?: string | null;
    courseTitle?: string | null;
    market?: string | null;
    gatewayId?: string | null;
    gatewayPaymentId?: string | null;
    updatedAt?: string;
    originalAmount?: string | number | null;
    discountAmount?: string | number | null;
    upgradeCredit?: string | null;
    /** Plan bought by this payment (item type PLAN). */
    planId?: string | null;
    planName?: string | null;
    /** The plan the buyer had before this purchase, when it was an upgrade. */
    upgradedFromPlanName?: string | null;
    /** GST contained in this payment (all prices are GST inclusive). */
    gst?: GstBreakdown;
    /** The buyer's current (highest) plan. */
    userCurrentPlan?: string | null;
    itemType?: string;
    invoiceNumber?: string | null;
    invoiceEmailStatus?: string | null;
    couponCode?: string | null;
    couponDiscountType?: string | null;
    couponDiscountValue?: string | null;
    orderItems?: Array<{ paymentId: string; courseId: string | null; courseTitle: string | null; amount: string; originalAmount?: string | null; discountAmount?: string | null; couponCode?: string | null; couponDiscountType?: string | null; couponDiscountValue?: string | null; currency: string; status: string }>;

    courseId?: string;
    metadata?: Record<string, string>;
}
export interface PaymentsResponse {
    data: Payment[];
    pagination?: {
        page: number;
        limit: number;
        total: number;
        totalPages?: number;
    };
}
export const paymentsApi = {
    async create(dto: CreatePaymentDto): Promise<PaymentResponse> {
        try {
            const { data } = await apiClient.post<PaymentResponse>('/payments', dto);
            return data as PaymentResponse;
        }
        catch (error: any) {
            const errorMessage = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to create payment';
            throw new Error(errorMessage);
        }
    },
    async createBulk(dto: CreateBulkPaymentDto): Promise<PaymentResponse> {
        try {
            const { data } = await apiClient.post<PaymentResponse>('/payments/bulk', dto);
            return data as PaymentResponse;
        }
        catch (error: any) {
            const errorMessage = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to create bulk payment';
            throw new Error(errorMessage);
        }
    },
    async verify(dto: VerifyPaymentDto): Promise<VerifyPaymentResponse> {
        try {
            const { data } = await apiClient.post<VerifyPaymentResponse>('/payments/verify', dto);
            return data as VerifyPaymentResponse;
        }
        catch (error: any) {
            const errorMessage = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to verify payment';
            throw new Error(errorMessage);
        }
    },
    async getAll(filters?: {
        search?: string;
        page?: number;
        limit?: number;
    }): Promise<PaymentsResponse> {
        try {
            const params = new URLSearchParams();
            if (filters?.search)
                params.set('search', filters.search);
            if (filters?.page)
                params.set('page', filters.page.toString());
            if (filters?.limit)
                params.set('limit', filters.limit.toString());
            const { data } = await apiClient.get<Payment[] | PaymentsResponse>(`/payments?${params.toString()}`);
            if (Array.isArray(data)) {
                return { data };
            }
            return data as PaymentsResponse;
        }
        catch (error: any) {
            const errorMessage = error.response?.data?.message || error.response?.data?.error || error.message || 'Failed to fetch payments';
            throw new Error(errorMessage);
        }
    },
};
