"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { axiosGet, axiosPost, axiosPut, axiosPatch, axiosDelete } from "@/lib/api/client";
import { CreateCompanyDto, UpdateCompanyDto, CompanyFilters, Company } from "@/lib/api/services/companies";
interface UseCompaniesParams {
    enabled?: boolean;
    filters?: CompanyFilters;
}
export function useCompanies({ enabled, filters }: UseCompaniesParams = {}) {
    const fetchCompanies = async (): Promise<Company[]> => {
        const params: Record<string, any> = {};
        if (filters?.search)
            params.search = filters.search;
        if (filters?.page)
            params.page = filters.page;
        if (filters?.limit)
            params.limit = filters.limit;
        const res = await axiosGet<Company[]>("companies", params);
        return res.data;
    };
    return useQuery({
        staleTime: Infinity,
        queryFn: fetchCompanies,
        enabled: enabled !== false,
        queryKey: queryKeys.companies.list(filters),
    });
}
interface UseCompanyParams {
    enabled?: boolean;
    id?: string;
}
export function useCompany({ enabled, id }: UseCompanyParams = {}) {
    const fetchCompany = async (): Promise<Company> => {
        const res = await axiosGet<Company>(`companies/${id}`);
        return res.data;
    };
    return useQuery({
        staleTime: Infinity,
        queryFn: fetchCompany,
        enabled: !!id && enabled !== false,
        queryKey: queryKeys.companies.detail(id),
    });
}
export const useCreateCompany = () => {
    const queryClient = useQueryClient();
    const fetchCreateCompanyMutationFunction = async (data: CreateCompanyDto): Promise<Company> => {
        const res = await axiosPost<Company>("companies", data);
        return res.data;
    };
    return useMutation({
        mutationKey: ["createCompany"],
        mutationFn: fetchCreateCompanyMutationFunction,
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: queryKeys.companies.all(),
            });
        },
    });
};
export const useUpdateCompany = () => {
    const queryClient = useQueryClient();
    const fetchUpdateCompanyMutationFunction = async ({ id, data, }: {
        id: string;
        data: UpdateCompanyDto;
    }): Promise<Company> => {
        const res = await axiosPut<Company>(`companies/${id}`, data);
        return res.data;
    };
    return useMutation({
        mutationKey: ["updateCompany"],
        mutationFn: fetchUpdateCompanyMutationFunction,
        onSuccess: (data, variables) => {
            queryClient.setQueryData(queryKeys.companies.detail(variables.id), data);
            queryClient.invalidateQueries({
                queryKey: queryKeys.companies.all(),
            });
        },
    });
};
export const useDeleteCompany = () => {
    const queryClient = useQueryClient();
    const fetchDeleteCompanyMutationFunction = async (id: string): Promise<void> => {
        await axiosDelete(`companies/${id}`);
    };
    return useMutation({
        mutationKey: ["deleteCompany"],
        mutationFn: fetchDeleteCompanyMutationFunction,
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: queryKeys.companies.all(),
            });
        },
    });
};

// ── Corporate-admin self-service hooks ────────────────────────────────────────

/** Returns the calling CORPORATE_ADMIN's own company (GET /api/companies/me). */
export function useMyCompany({ enabled = true }: { enabled?: boolean } = {}) {
    return useQuery<Company>({
        staleTime: 60_000,
        retry: 1,
        queryFn: async () => {
            const res = await axiosGet<Company>("companies/me");
            return res.data;
        },
        enabled,
        queryKey: ["companies", "me"],
    });
}

/** Paginated list of users in the calling CORPORATE_ADMIN's company (GET /api/companies/me/users). */
export function useMyCompanyUsers({ enabled = true, filters }: {
    enabled?: boolean;
    filters?: { search?: string; page?: number; limit?: number };
} = {}) {
    return useQuery<{ data: Array<{ id: string; email: string; firstName?: string | null; lastName?: string | null; role: string; createdAt?: string }>; pagination: any }>({
        staleTime: 30_000,
        retry: 1,
        queryFn: async () => {
            const params: Record<string, any> = {};
            if (filters?.search) params.search = filters.search;
            if (filters?.page) params.page = filters.page;
            if (filters?.limit) params.limit = filters.limit;
            const res = await axiosGet<{ data: any[]; pagination: any }>("companies/me/users", params);
            return res.data;
        },
        enabled,
        queryKey: ["companies", "me", "users", filters],
    });
}

/** Updates the calling CORPORATE_ADMIN's own company (PATCH /api/companies/me). */
export const useUpdateMyCompany = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationKey: ["updateMyCompany"],
        mutationFn: async (data: UpdateCompanyDto): Promise<Company> => {
            const res = await axiosPatch<Company>("companies/me", data);
            return res.data;
        },
        onSuccess: (data) => {
            queryClient.setQueryData(["companies", "me"], data);
        },
    });
};
