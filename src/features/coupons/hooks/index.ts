import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { couponsApi } from '../api';
import type { CouponFilters, CreateCouponDto, UpdateCouponDto } from '../types';
import { toast } from 'sonner';
export const couponKeys = {
    all: ['coupons'] as const,
    list: (filters?: CouponFilters) => [...couponKeys.all, 'list', filters] as const,
    detail: (id: string) => [...couponKeys.all, 'detail', id] as const,
};
export function useCoupons(filters?: CouponFilters) {
    return useQuery({
        queryKey: couponKeys.list(filters),
        queryFn: () => couponsApi.getAll(filters),
        refetchInterval: 15000,
        refetchOnWindowFocus: true,
    });
}
export function useCoupon(couponId: string | undefined) {
    return useQuery({
        queryKey: couponKeys.detail(couponId!),
        queryFn: () => couponsApi.getById(couponId!),
        enabled: !!couponId,
    });
}
export function useCreateCoupon() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (dto: CreateCouponDto) => couponsApi.create(dto),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: couponKeys.all });
            queryClient.invalidateQueries({ queryKey: ['plans'] });
            toast.success('Coupon created successfully');
        },
        onError: (error: unknown) => {
            toast.error((error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create coupon');
        },
    });
}
export function useUpdateCoupon() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ couponId, dto }: {
            couponId: string;
            dto: UpdateCouponDto;
        }) => couponsApi.update(couponId, dto),
        onSuccess: (data) => {
            queryClient.invalidateQueries({ queryKey: couponKeys.all });
            queryClient.invalidateQueries({ queryKey: ['plans'] });
            queryClient.setQueryData(couponKeys.detail(data.couponId), data);
            toast.success('Coupon updated successfully');
        },
        onError: (error: unknown) => {
            toast.error((error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update coupon');
        },
    });
}
export function useToggleCouponStatus() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ couponId, activate }: {
            couponId: string;
            activate: boolean;
        }) => activate ? couponsApi.activate(couponId) : couponsApi.deactivate(couponId),
        onSuccess: (result, { activate }) => {
            queryClient.invalidateQueries({ queryKey: couponKeys.all });
            queryClient.invalidateQueries({ queryKey: ['plans'] });
            toast.success(activate && !result.isActive ? 'Coupon scheduled for its start date' : `Coupon ${activate ? 'activated' : 'deactivated'}`);
        },
        onError: (error: unknown) => {
            toast.error((error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update coupon status');
        },
    });
}
export function useAdvertiseCoupon() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ couponId, days, planIds }: { couponId: string; days: number; planIds: string[] }) => couponsApi.advertise(couponId, { days, planIds }),
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: couponKeys.all });
            // Plans and modules carry the offer: refresh them so the website shows it at once.
            queryClient.invalidateQueries({ queryKey: ['plans'] });
            queryClient.invalidateQueries({ queryKey: ['courses'] });
            const until = result.advertisedUntil ? new Date(result.advertisedUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
            toast.success(result.endsEarly ? `Advertised until ${until}, when the coupon ends` : `Advertised until ${until}`);
        },
        onError: (error: unknown) => {
            toast.error((error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Could not advertise this coupon');
        },
    });
}
export function useCouponPlanLinks(enabled = true) {
    return useQuery({ queryKey: [...couponKeys.all, 'plan-links'], queryFn: couponsApi.planLinks, enabled });
}
export function useStopAdvertisingCoupon() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (couponId: string) => couponsApi.stopAdvertising(couponId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: couponKeys.all });
            queryClient.invalidateQueries({ queryKey: ['plans'] });
            queryClient.invalidateQueries({ queryKey: ['courses'] });
            toast.success('Removed from the website');
        },
        onError: (error: unknown) => {
            toast.error((error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Could not stop advertising this coupon');
        },
    });
}
export function useDeleteCoupon() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (couponId: string) => couponsApi.delete(couponId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: couponKeys.all });
            queryClient.invalidateQueries({ queryKey: ['plans'] });
            toast.success('Coupon deleted');
        },
        onError: (error: unknown) => {
            toast.error((error as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to delete coupon');
        },
    });
}
export function useValidateCoupon() {
    return useMutation({
        mutationFn: couponsApi.validate,
    });
}
export function useValidateBulkCoupon() {
    return useMutation({
        mutationFn: couponsApi.validateBulk,
    });
}
