"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { PageLoader } from "@/components/ui/page-loader";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query-keys";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MARKETS, formatMoney, getMarket, type MarketCode } from "@/lib/market";

type PriceRow = { market: MarketCode; amount: string; compareAtAmount: string };
type ApiPrice = { market: MarketCode; currency: string; amount: string; compareAtAmount: string | null };

function priceRows(prices: ApiPrice[]): PriceRow[] {
    return MARKETS.map(({ code }) => {
        const price = prices.find((item) => item.market === code);
        return { market: code, amount: price?.amount ?? "", compareAtAmount: price?.compareAtAmount ?? "" };
    });
}

const MONEY = /^\d{1,8}(\.\d{1,2})?$/;

function validate(row: PriceRow): string | null {
    const name = getMarket(row.market).name;
    if (!MONEY.test(row.amount.trim()) || Number(row.amount) <= 0) return `${name}: enter a price greater than 0 (up to 2 decimals).`;
    if (row.compareAtAmount.trim()) {
        if (!MONEY.test(row.compareAtAmount.trim())) return `${name}: the original price must be a number (up to 2 decimals).`;
        if (Number(row.compareAtAmount) < Number(row.amount)) return `${name}: the original price must be at least the price.`;
    }
    return null;
}

function apiError(error: unknown): string {
    const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
    return (Array.isArray(message) ? message[0] : message) || "Could not save the prices. Please try again.";
}

/**
 * Admin editor for a module's price in each country. Every amount is charged
 * exactly as entered, in that country's currency; nothing is converted.
 */
export function CountryPricesPanel({ courseId, sectionId }: { courseId: string; sectionId?: string }) {
    const resource = sectionId ? `/sections/${sectionId}/prices` : `/courses/${courseId}/prices`;
    const queryClient = useQueryClient();
    const queryKey = sectionId ? ["section-prices", sectionId] : ["course-prices", courseId];
    const { data, isLoading, isError } = useQuery({
        queryKey,
        queryFn: async () => (await apiClient.get<{ prices: ApiPrice[] }>(resource)).data.prices,
    });
    const [rows, setRows] = useState<PriceRow[]>([]);

    useEffect(() => {
        if (data) {
            setRows(priceRows(data));
        }
    }, [data]);

    const dirty = JSON.stringify(rows) !== JSON.stringify(priceRows(data ?? []));
    const pricedCount = rows.filter((row) => Number(row.amount) > 0).length;

    const save = useMutation({
        mutationFn: async (list: PriceRow[]) =>
            (
                await apiClient.put<{ prices: ApiPrice[] }>(resource, {
                    prices: list.filter(row => !sectionId || row.amount.trim()).map((row) => ({
                        market: row.market,
                        amount: Number(row.amount),
                        compareAtAmount: row.compareAtAmount.trim() ? Number(row.compareAtAmount) : null,
                    })),
                })
            ).data.prices,
        onSuccess: (prices) => {
            queryClient.setQueryData(queryKey, prices);
            // Catalogue pages show the new prices straight away.
            queryClient.invalidateQueries({ queryKey: queryKeys.courses.all() });
            toast.success("Country prices saved");
        },
        onError: (error) => toast.error(apiError(error)),
    });

    const update = (market: MarketCode, field: "amount" | "compareAtAmount", value: string) =>
        setRows((current) => current.map((row) => (row.market === market ? { ...row, [field]: value } : row)));

    const onSave = () => {
        const problem = rows.filter(row => !sectionId || row.amount.trim()).map(validate).find(Boolean);
        if (problem) {
            toast.error(problem);
            return;
        }
        save.mutate(rows);
    };

    return (
        <div className="space-y-4">
            {isLoading ? (
                <PageLoader variant="inline" label="Loading prices" />
            ) : isError ? (
                <p className="text-sm text-[var(--ls-risk)]">Prices could not be loaded. Refresh the page to try again.</p>
            ) : (
                <>
                    <p className="text-sm font-medium text-[var(--ls-ink)]" role="status">
                        {pricedCount} of {MARKETS.length} country prices set
                    </p>
                        <ul className="divide-y divide-[var(--ls-divider)] rounded-md border border-[var(--ls-divider)]">
                            {rows.map((row) => {
                                const market = getMarket(row.market);
                                return (
                                    <li key={row.market} className="grid grid-cols-1 gap-3 p-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-end">
                                        <div className="text-sm font-medium text-[var(--ls-ink)]">
                                            <span aria-hidden="true">{market.flag}</span> {market.name}
                                            <span className="block text-xs font-normal text-[var(--ls-ink-quiet)]">
                                                {market.currency} · {market.gateway === "RAZORPAY" ? "Razorpay" : "Stripe"}
                                            </span>
                                        </div>
                                        <label className="space-y-1 text-xs text-[var(--ls-ink-quiet)]">
                                            Price ({market.currency})
                                            <Input
                                                inputMode="decimal"
                                                value={row.amount}
                                                onChange={(event) => update(row.market, "amount", event.target.value)}
                                                aria-label={`${market.name} price in ${market.currency}`}
                                            />
                                        </label>
                                        <label className="space-y-1 text-xs text-[var(--ls-ink-quiet)]">
                                            Original price (optional)
                                            <Input
                                                inputMode="decimal"
                                                value={row.compareAtAmount}
                                                onChange={(event) => update(row.market, "compareAtAmount", event.target.value)}
                                                aria-label={`${market.name} original price in ${market.currency}`}
                                            />
                                        </label>
                                        {row.amount && validate(row) === null ? (
                                            <p className="text-xs text-[var(--ls-ink-quiet)] sm:col-span-3">
                                                Buyers in {market.name} pay {formatMoney(row.amount, market.currency)}
                                                {row.compareAtAmount ? ` (shown against ${formatMoney(row.compareAtAmount, market.currency)})` : ""}.
                                            </p>
                                        ) : null}
                                    </li>
                                );
                            })}
                        </ul>
                    <div className="flex justify-end">
                        <Button type="button" onClick={onSave} disabled={!dirty || save.isPending}>
                            {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                            Save prices
                        </Button>
                    </div>
                </>
            )}
        </div>
    );
}
