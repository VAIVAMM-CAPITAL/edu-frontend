import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "@/lib/api/client";

/** A country code (US, UK, AE, IN, SG, MY) or every country. */
export type KpiMarket = "ALL" | "US" | "UK" | "AE" | "IN" | "SG" | "MY";

/** Payments that could not be converted to rupees (no exchange rate for their day). */
export interface Unconverted { currency: string; amount: string; payments: number }

export interface DailyPayments {
    month: string;
    market: KpiMarket;
    timeZone: string;
    days: { date: string; payments: number; amountInr: string; future: boolean }[];
    totals: { payments: number; amountInr: string };
    unconverted: Unconverted[];
}

export interface MonthlyPayments {
    year: number;
    market: KpiMarket;
    timeZone: string;
    months: { month: string; payments: number; amountInr: string }[];
    totals: { payments: number; amountInr: string };
    unconverted: Unconverted[];
}

export interface RevenueKpi {
    period: "month" | "year";
    value: string;
    market: KpiMarket;
    totalInr: string;
    payments: number;
    months?: { month: string; payments: number; amountInr: string }[];
    byCurrency: { currency: string; amount: string; amountInr: string; payments: number; fullyConverted: boolean }[];
    unconverted: Unconverted[];
    rateSource: string;
    timeZone: string;
}

export interface PlanMembers {
    plans: { planId: string; name: string; tier: number; members: number }[];
    totalMembers: number;
}

export const kpiKeys = {
    all: ["analytics", "kpi"] as const,
    daily: (month: string, market: KpiMarket) => ["analytics", "kpi", "daily", month, market] as const,
    monthly: (year: number, market: KpiMarket) => ["analytics", "kpi", "monthly", year, market] as const,
    revenue: (period: string, value: string, market: KpiMarket) => ["analytics", "kpi", "revenue", period, value, market] as const,
    plans: ["analytics", "kpi", "plans"] as const,
};

/** Fresh enough for a dashboard; refreshed every minute while it is open. */
const live = { staleTime: 30_000, refetchInterval: 60_000, keepPreviousData: true } as const;

export function useDailyPayments(month: string, market: KpiMarket) {
    return useQuery({ queryKey: kpiKeys.daily(month, market), queryFn: async () => (await axiosGet<DailyPayments>("analytics/kpi/daily-payments", { month, market })).data, ...live });
}

export function useMonthlyPayments(year: number, market: KpiMarket) {
    return useQuery({ queryKey: kpiKeys.monthly(year, market), queryFn: async () => (await axiosGet<MonthlyPayments>("analytics/kpi/monthly-payments", { year, market })).data, ...live });
}

export function useRevenue(period: "month" | "year", value: string, market: KpiMarket = "ALL") {
    return useQuery({ queryKey: kpiKeys.revenue(period, value, market), queryFn: async () => (await axiosGet<RevenueKpi>("analytics/kpi/revenue", { period, value, market })).data, ...live });
}

export function usePlanMembers() {
    return useQuery({ queryKey: kpiKeys.plans, queryFn: async () => (await axiosGet<PlanMembers>("analytics/kpi/plan-members")).data, ...live });
}

/** "2026-11" in India time, the zone the KPIs are reported in. */
export function currentReportMonth(): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);
}

/** The last `count` months, newest first: ["2026-11", "2026-10", ...]. */
export function recentMonths(count = 12): string[] {
    const [year, month] = currentReportMonth().split("-").map(Number);
    return Array.from({ length: count }, (_, index) => {
        const date = new Date(Date.UTC(year, month - 1 - index, 1));
        return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    });
}

export const monthLabel = (month: string, style: "long" | "short" = "long") =>
    new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: style, year: "numeric", timeZone: "UTC" });
