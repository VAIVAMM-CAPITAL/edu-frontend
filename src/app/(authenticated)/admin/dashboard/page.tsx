"use client";
import { useState, type ReactNode } from "react";
import { AlertTriangle, Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StatsCardSkeleton } from "@/components/cards/stats-card-skeleton";
import { LearningPageHeader, LearningSurface, Panel, SectionHeading } from "@/components/learning/learning-surface";
import { MetricTile } from "@/components/learning/metric-tile";
import { BarChart, DonutChart, PointChart, SLICE_COLOURS } from "@/components/charts/kpi-charts";
import { usePlatformStats, useTopCourses } from "@/features/analytics/hooks/use-analytics";
import {
    currentReportMonth,
    monthLabel,
    recentMonths,
    useDailyPayments,
    useMonthlyPayments,
    usePlanMembers,
    useRevenue,
    type KpiMarket,
    type Unconverted,
} from "@/features/analytics/kpi.api";
import { MARKETS, formatMoney } from "@/lib/market";
import { cn } from "@/lib/utils";

const inr = (amount: string | number) => formatMoney(amount, "INR");
/** Short axis labels in Indian units (₹50K, ₹1.2L, ₹3.4Cr); exact amounts are in the tooltips. */
const inrTick = (amount: number) => {
    const trim = (value: number) => String(Math.round(value * 10) / 10);
    if (amount >= 1e7) return `₹${trim(amount / 1e7)}Cr`;
    if (amount >= 1e5) return `₹${trim(amount / 1e5)}L`;
    if (amount >= 1e3) return `₹${trim(amount / 1e3)}K`;
    return `₹${Math.round(amount)}`;
};
const plural = (count: number, one: string, many: string) => `${count.toLocaleString()} ${count === 1 ? one : many}`;
const thisYear = Number(currentReportMonth().slice(0, 4));
const YEARS = [thisYear, thisYear - 1, thisYear - 2];

/** A KPI card: title, short description, its own filters, then the content. */
function KpiCard({ id, title, description, controls, children, className }: { id: string; title: string; description: string; controls?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <section aria-labelledby={id} className={cn("flex min-w-0 flex-col", className)}>
            <Panel className="flex h-full flex-col gap-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h2 id={id} className="text-base font-semibold text-[var(--ls-ink)]">{title}</h2>
                        <p className="mt-0.5 text-xs text-[var(--ls-ink-quiet)]">{description}</p>
                    </div>
                    {controls ? <div className="flex flex-wrap items-center gap-2">{controls}</div> : null}
                </div>
                <div className="min-w-0 flex-1">{children}</div>
            </Panel>
        </section>
    );
}

function Picker<T extends string>({ label, value, onChange, options, width = "w-40" }: { label: string; value: T; onChange: (value: T) => void; options: { value: T; label: string }[]; width?: string }) {
    return (
        <Select value={value} onValueChange={(next) => onChange(next as T)}>
            <SelectTrigger aria-label={label} className={cn("h-9 text-xs", width)}><SelectValue /></SelectTrigger>
            <SelectContent>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent>
        </Select>
    );
}

const COUNTRY_OPTIONS: { value: KpiMarket; label: string }[] = [
    { value: "ALL", label: "All countries" },
    ...MARKETS.map((market) => ({ value: market.code as KpiMarket, label: `${market.flag} ${market.name}` })),
];
const MONTH_OPTIONS = recentMonths(24).map((month) => ({ value: month, label: monthLabel(month) }));
const YEAR_OPTIONS = YEARS.map((year) => ({ value: String(year), label: String(year) }));

function Unconverted({ items }: { items: Unconverted[] }) {
    if (!items.length) return null;
    return (
        <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-[var(--ls-ink)]" data-testid="kpi-unconverted">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
            <span>Not in the rupee total yet (no exchange rate for their day): {items.map((item) => `${formatMoney(item.amount, item.currency)} from ${plural(item.payments, "payment", "payments")}`).join(", ")}. They are added once the rate is available.</span>
        </p>
    );
}

function LoadState({ isLoading, isError, onRetry, height = "h-56" }: { isLoading: boolean; isError: boolean; onRetry: () => void; height?: string }) {
    if (isLoading) return <Skeleton className={cn("w-full rounded-lg", height)} />;
    if (isError) {
        return (
            <div className={cn("flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-[var(--ls-divider)] text-center text-sm text-[var(--ls-ink-quiet)]", height)}>
                This chart could not be loaded.
                <Button size="sm" variant="outline" className="gap-2" onClick={onRetry}><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />Try again</Button>
            </div>
        );
    }
    return null;
}

function RevenueCard() {
    const [period, setPeriod] = useState<"month" | "year">("month");
    const [month, setMonth] = useState(currentReportMonth());
    const [year, setYear] = useState(String(thisYear));
    const value = period === "month" ? month : year;
    const revenue = useRevenue(period, value);
    const data = revenue.data;
    return (
        <KpiCard
            id="kpi-revenue"
            title="Revenue"
            description="Every completed payment, converted to rupees at its own day's ECB rate. A year is the sum of its months."
            className="lg:col-span-2"
            controls={<>
                <div role="group" aria-label="Revenue period" className="inline-flex rounded-lg border border-[var(--ls-divider)] p-0.5">
                    {(["month", "year"] as const).map((option) => (
                        <button key={option} type="button" aria-pressed={period === option} onClick={() => setPeriod(option)}
                            className={cn("h-8 rounded-md px-3 text-xs font-medium capitalize", period === option ? "bg-[var(--ls-ink)] text-[var(--ls-paper)]" : "text-[var(--ls-ink-quiet)] hover:text-[var(--ls-ink)]")}>
                            {option}
                        </button>
                    ))}
                </div>
                {period === "month"
                    ? <Picker label="Revenue month" value={month} onChange={setMonth} options={MONTH_OPTIONS} />
                    : <Picker label="Revenue year" value={year} onChange={setYear} options={YEAR_OPTIONS} width="w-24" />}
            </>}
        >
            {!data ? <LoadState isLoading={revenue.isLoading} isError={revenue.isError} onRetry={() => void revenue.refetch()} height="h-40" /> : (
                <div className="grid gap-5">
                    <div className="space-y-4">
                        <div>
                            <p className="text-xs uppercase tracking-wider text-[var(--ls-ink-quiet)]">{data.period === "month" ? monthLabel(data.value) : data.value}</p>
                            <p className="mt-1 text-3xl font-semibold tabular-nums text-[var(--ls-ink)]" data-testid="kpi-revenue-total">{inr(data.totalInr)}</p>
                            <p className="mt-1 text-sm text-[var(--ls-ink-quiet)]">from {plural(data.payments, "completed payment", "completed payments")}</p>
                        </div>
                        {data.byCurrency.length > 0 && (
                            <table className="w-full text-sm" data-testid="kpi-revenue-currencies">
                                <caption className="sr-only">Revenue by payment currency</caption>
                                <thead className="text-xs text-[var(--ls-ink-quiet)]">
                                    <tr><th scope="col" className="pb-1.5 text-left font-medium">Paid in</th><th scope="col" className="pb-1.5 text-right font-medium">Amount</th><th scope="col" className="pb-1.5 text-right font-medium">In rupees</th></tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--ls-divider)]">
                                    {data.byCurrency.map((row) => (
                                        <tr key={row.currency}>
                                            <th scope="row" className="py-1.5 text-left font-medium text-[var(--ls-ink)]">{row.currency} <span className="font-normal text-[var(--ls-ink-quiet)]">· {plural(row.payments, "payment", "payments")}</span></th>
                                            <td className="py-1.5 text-right tabular-nums">{formatMoney(row.amount, row.currency)}</td>
                                            <td className="py-1.5 text-right tabular-nums text-[var(--ls-ink)]">{row.fullyConverted ? inr(row.amountInr) : `${inr(row.amountInr)}*`}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                        <Unconverted items={data.unconverted} />
                        <p className="text-[11px] text-[var(--ls-ink-quiet)]">Rates: {data.rateSource}. Days in India time.</p>
                    </div>
                    {data.period === "year" && data.months ? (
                        <BarChart
                            caption={`Revenue per month in ${data.value}, in rupees`}
                            valueHeading="Rupees"
                            integer={false}
                            formatValue={inrTick}
                            data={data.months.map((row) => ({
                                key: monthLabel(row.month),
                                label: monthLabel(row.month, "short").slice(0, 3),
                                value: Number(row.amountInr),
                                muted: row.month > currentReportMonth(),
                                detail: <><p className="font-semibold">{monthLabel(row.month)}</p><p>{inr(row.amountInr)}</p><p className="text-xs">{plural(row.payments, "payment", "payments")}</p></>,
                            }))}
                        />
                    ) : null}
                </div>
            )}
        </KpiCard>
    );
}

function DailyPaymentsCard() {
    const [month, setMonth] = useState(currentReportMonth());
    const [market, setMarket] = useState<KpiMarket>("ALL");
    const daily = useDailyPayments(month, market);
    const data = daily.data;
    return (
        <KpiCard
            id="kpi-daily"
            title="Daily payments"
            description="Completed payments on each day of the month."
            controls={<>
                <Picker label="Daily payments month" value={month} onChange={setMonth} options={MONTH_OPTIONS} />
                <Picker label="Daily payments country" value={market} onChange={setMarket} options={COUNTRY_OPTIONS} width="w-44" />
            </>}
        >
            {!data ? <LoadState isLoading={daily.isLoading} isError={daily.isError} onRetry={() => void daily.refetch()} /> : (
                <div className="space-y-3">
                    <p className="text-sm text-[var(--ls-ink-quiet)]" data-testid="kpi-daily-total"><span className="font-semibold text-[var(--ls-ink)]">{plural(data.totals.payments, "payment", "payments")}</span> · {inr(data.totals.amountInr)} in {monthLabel(data.month)}</p>
                    <PointChart
                        caption={`Payments per day in ${monthLabel(data.month)}, ${COUNTRY_OPTIONS.find((option) => option.value === data.market)?.label}`}
                        valueHeading="Payments"
                        data={data.days.map((day) => ({
                            key: day.date,
                            label: String(Number(day.date.slice(8))),
                            value: day.payments,
                            muted: day.future,
                            detail: <><p className="font-semibold">{new Date(`${day.date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}</p><p>{plural(day.payments, "payment", "payments")}</p><p className="text-xs">{inr(day.amountInr)}</p></>,
                        }))}
                    />
                    <Unconverted items={data.unconverted} />
                </div>
            )}
        </KpiCard>
    );
}

function MonthlyPaymentsCard() {
    const [year, setYear] = useState(String(thisYear));
    const [market, setMarket] = useState<KpiMarket>("ALL");
    const monthly = useMonthlyPayments(Number(year), market);
    const data = monthly.data;
    return (
        <KpiCard
            id="kpi-monthly"
            title="Monthly payments"
            description="Completed payments grouped by month."
            controls={<>
                <Picker label="Monthly payments year" value={year} onChange={setYear} options={YEAR_OPTIONS} width="w-24" />
                <Picker label="Monthly payments country" value={market} onChange={setMarket} options={COUNTRY_OPTIONS} width="w-44" />
            </>}
        >
            {!data ? <LoadState isLoading={monthly.isLoading} isError={monthly.isError} onRetry={() => void monthly.refetch()} /> : (
                <div className="space-y-3">
                    <p className="text-sm text-[var(--ls-ink-quiet)]" data-testid="kpi-monthly-total"><span className="font-semibold text-[var(--ls-ink)]">{plural(data.totals.payments, "payment", "payments")}</span> · {inr(data.totals.amountInr)} in {data.year}</p>
                    <BarChart
                        caption={`Payments per month in ${data.year}, ${COUNTRY_OPTIONS.find((option) => option.value === data.market)?.label}`}
                        valueHeading="Payments"
                        data={data.months.map((row) => ({
                            key: monthLabel(row.month),
                            label: monthLabel(row.month, "short").slice(0, 3),
                            value: row.payments,
                            muted: row.month > currentReportMonth(),
                            detail: <><p className="font-semibold">{monthLabel(row.month)}</p><p>{plural(row.payments, "payment", "payments")}</p><p className="text-xs">{inr(row.amountInr)}</p></>,
                        }))}
                    />
                    <Unconverted items={data.unconverted} />
                </div>
            )}
        </KpiCard>
    );
}

function PlanMembersCard() {
    const members = usePlanMembers();
    const data = members.data;
    return (
        <KpiCard id="kpi-plans" title="Members by plan" description="People on each plan right now. Each person counts once, on their highest plan.">
            {!data ? <LoadState isLoading={members.isLoading} isError={members.isError} onRetry={() => void members.refetch()} height="h-44" /> : (
                <DonutChart
                    caption="Members on each plan"
                    centreLabel={data.totalMembers === 1 ? "member" : "members"}
                    unit={["member", "members"]}
                    slices={data.plans.map((plan, index) => ({ key: plan.planId, label: plan.name, value: plan.members, colour: SLICE_COLOURS[index % SLICE_COLOURS.length] }))}
                />
            )}
        </KpiCard>
    );
}

export default function AdminDashboardPage() {
    const { data: stats, isLoading } = usePlatformStats();
    const { data: topCourses } = useTopCourses({ enabled: true, filters: { limit: 5 } });
    const plans = usePlanMembers();
    const revenue = useRevenue("month", currentReportMonth());
    const platform = stats as { totalUsers?: number; totalCourses?: number; totalEnrollments?: number } | undefined;

    return (
        <LearningSurface width="wide">
            <LearningPageHeader
                title="Admin dashboard"
                description="Payments, revenue and members at a glance. Amounts are completed payments in rupees; days are in India time."
                actions={
                    <Button
                        variant="outline"
                        onClick={() => {
                            const rows = [
                                { Metric: "Total users", Value: platform?.totalUsers ?? 0 },
                                { Metric: "Published modules", Value: platform?.totalCourses ?? 0 },
                                { Metric: "Total enrolments", Value: platform?.totalEnrollments ?? 0 },
                                { Metric: "Members on plans", Value: plans.data?.totalMembers ?? 0 },
                                { Metric: `Revenue ${monthLabel(currentReportMonth())} (INR)`, Value: revenue.data?.totalInr ?? "" },
                            ];
                            const { exportToCSV } = require("@/lib/utils/export");
                            exportToCSV(rows, "admin_dashboard_export");
                        }}
                    >
                        <Download aria-hidden="true" className="mr-2 h-4 w-4" />
                        Export CSV
                    </Button>
                }
            />

            <div className="space-y-6">
                <section aria-labelledby="metrics-heading" className="space-y-3">
                    <SectionHeading id="metrics-heading" title="Platform totals" />
                    {platform && !isLoading ? (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <MetricTile label="Total users" value={(platform.totalUsers ?? 0).toLocaleString()} hint="All platform users" />
                            <MetricTile label="Published modules" value={(platform.totalCourses ?? 0).toLocaleString()} hint="In the catalogue" />
                            <MetricTile label="Total enrolments" value={(platform.totalEnrollments ?? 0).toLocaleString()} hint="Module enrolments" />
                            <MetricTile label="Members on plans" value={(plans.data?.totalMembers ?? 0).toLocaleString()} hint="People with an active plan" />
                        </div>
                    ) : isLoading ? (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <StatsCardSkeleton />
                            <StatsCardSkeleton />
                            <StatsCardSkeleton />
                            <StatsCardSkeleton />
                        </div>
                    ) : (
                        <Panel className="p-4"><p className="text-sm text-[var(--ls-risk)]">Failed to load stats. Please try refreshing.</p></Panel>
                    )}
                </section>

                <div className="grid gap-4 lg:grid-cols-3">
                    <RevenueCard />
                    <PlanMembersCard />
                </div>

                <div className="grid gap-4 xl:grid-cols-2">
                    <DailyPaymentsCard />
                    <MonthlyPaymentsCard />
                </div>

                {Array.isArray(topCourses) && topCourses.length > 0 ? (
                    <section aria-labelledby="top-courses-heading" className="space-y-3">
                        <SectionHeading id="top-courses-heading" title="Top modules by enrolment" />
                        <Panel className="overflow-hidden">
                            <ol className="divide-y divide-[var(--ls-divider)]">
                                {(topCourses as { courseId: string; courseTitle: string; enrollments: number }[]).map((course, index) => (
                                    <li key={course.courseId} className="flex items-center gap-3 px-4 py-2.5">
                                        <span className="ls-nums w-5 shrink-0 text-sm text-[var(--ls-ink-quiet)]">{index + 1}</span>
                                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--ls-ink)]">{course.courseTitle}</span>
                                        <span className="ls-nums shrink-0 text-sm text-[var(--ls-ink-quiet)]">{course.enrollments} enrolments</span>
                                    </li>
                                ))}
                            </ol>
                        </Panel>
                    </section>
                ) : null}
            </div>
        </LearningSurface>
    );
}
