"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useQueries } from "@tanstack/react-query";
import { AlertTriangle, BookOpen, Crown, Download, GraduationCap, RefreshCw, UserRound, Users, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Panel } from "@/components/learning/learning-surface";
import { ColumnChart, DashCard, dashboardStyles as styles, Meters, SortableTable, StatRow, TONES, Trend } from "@/components/dashboard/dashboard-parts";
import { RecentActivity } from "@/features/analytics/components/recent-activity";
import { analyticsApi } from "@/lib/api/services/analytics";
import { queryKeys } from "@/lib/query-keys";
import { useAuthStore } from "@/lib/store/auth-store";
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
            <Panel className="kpi-panel flex h-full flex-col gap-4 rounded-[13px] p-4 shadow-none">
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

/** Enrolments per module in a period, beside that period's revenue and how it compares with the one before. */
const month = currentReportMonth();
const [, previousMonth] = recentMonths(2);
const monthRange = (value: string) => {
    const [year, number] = value.split("-").map(Number);
    return { startDate: `${value}-01`, endDate: new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10) };
};
const RANGES = [
    { value: "month", label: "This month", filters: monthRange(month), revenue: ["month", month, previousMonth] },
    { value: "last", label: "Last month", filters: monthRange(previousMonth), revenue: ["month", previousMonth, recentMonths(3)[2]] },
    { value: "year", label: "This year", filters: { startDate: `${thisYear}-01-01`, endDate: `${thisYear}-12-31` }, revenue: ["year", String(thisYear), String(thisYear - 1)] },
] as const;

function TopModulesCard() {
    const [range, setRange] = useState<(typeof RANGES)[number]["value"]>("year");
    const selected = RANGES.find((item) => item.value === range)!;
    const top = useTopCourses({ enabled: true, filters: { limit: 5, ...selected.filters } });
    const [period, value, before] = selected.revenue;
    const revenue = useRevenue(period, value);
    const earlier = useRevenue(period, before);
    const now = Number(revenue.data?.totalInr ?? 0);
    const then = Number(earlier.data?.totalInr ?? 0);
    return (
        <DashCard id="top-courses-heading" title="Top modules by enrolment" action={
            <Select value={range} onValueChange={(next) => setRange(next as typeof range)}>
                <SelectTrigger aria-label="Period" className={styles.select}><SelectValue /></SelectTrigger>
                <SelectContent>{RANGES.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
            </Select>
        }>
            {top.isLoading || top.isError ? <div className="px-[17px] pb-[17px]"><LoadState isLoading={top.isLoading} isError={top.isError} onRetry={() => void top.refetch()} height="h-[300px]" /></div>
                : !top.data?.length ? <p className={styles.empty}>No enrolments in this period.</p> : (
                    <ColumnChart
                        unit="enrolments"
                        data={top.data.map((item) => ({ key: item.courseId, label: item.courseTitle, value: item.enrollments }))}
                        figure={<><strong>{revenue.data ? inr(now).replace(/\.00$/, "") : "–"}</strong><Trend change={then > 0 ? ((now - then) / then) * 100 : null} label={`Revenue, ${selected.label.toLowerCase()}`} /></>}
                    />
                )}
        </DashCard>
    );
}

function ModuleBreakdownCard() {
    const top = useTopCourses({ enabled: true, filters: { limit: 8 } });
    const modules = top.data ?? [];
    const results = useQueries({ queries: modules.map((item) => ({ queryKey: queryKeys.analytics.coursePerformance(item.courseId), queryFn: () => analyticsApi.getCoursePerformance(item.courseId), staleTime: 60_000 })) });
    const rows = modules.map((item, index) => ({ ...item, performance: results[index]?.data }));
    const percent = (value?: number) => (value === undefined ? "–" : `${Math.round(value)}%`);
    return (
        <DashCard id="breakdown-heading" title="Engagement breakdown">
            {top.isLoading || top.isError ? <div className="px-[17px] pb-[17px]"><LoadState isLoading={top.isLoading} isError={top.isError} onRetry={() => void top.refetch()} /></div>
                : !rows.length ? <p className={styles.empty}>Modules appear here after the first enrolment.</p> : (
                    <SortableTable
                        caption="Enrolments, completion and progress per module"
                        rows={rows}
                        rowKey={(row) => row.courseId}
                        columns={[
                            { key: "title", label: "Module", value: (row) => row.courseTitle, render: (row) => <Link href={`/admin/courses/${row.courseId}`}>{row.courseTitle}</Link> },
                            { key: "enrolments", label: "Enrolments", value: (row) => row.performance?.enrollments ?? row.enrollments },
                            { key: "completion", label: "Completion rate", value: (row) => row.performance?.completionRate ?? null, render: (row) => percent(row.performance?.completionRate) },
                            { key: "progress", label: "Avg progress", value: (row) => row.performance?.averageProgress ?? null, render: (row) => (row.performance ? `${Math.round(row.performance.averageProgress)} / 100` : "–") },
                        ]}
                    />
                )}
        </DashCard>
    );
}

const PLAN_METERS = [["#16794a", "#3cc98a"], ["#b8892c", "#ecd08d"], ["#c96a1b", "#f3b46f"], ["#3b342b", "#a08a63"]];

function MembershipOverviewCard({ totalUsers }: { totalUsers: number }) {
    const members = usePlanMembers();
    const data = members.data;
    return (
        <DashCard id="membership-heading" title="Membership overview" ruled>
            {!data ? <div className="p-4"><LoadState isLoading={members.isLoading} isError={members.isError} onRetry={() => void members.refetch()} /></div> : (
                <Meters items={[
                    { key: "all", label: "Members on plans", icon: UsersRound, value: data.totalMembers, total: totalUsers, note: totalUsers ? `${Math.round((data.totalMembers / totalUsers) * 100)}% of users` : undefined, from: PLAN_METERS[0][0], to: PLAN_METERS[0][1] },
                    ...data.plans.map((plan, index) => ({ key: plan.planId, label: plan.name, icon: Crown, value: plan.members, total: data.totalMembers, note: data.totalMembers ? `${Math.round((plan.members / data.totalMembers) * 100)}%` : undefined, from: PLAN_METERS[(index % 3) + 1][0], to: PLAN_METERS[(index % 3) + 1][1] })),
                ]} />
            )}
        </DashCard>
    );
}

export default function AdminDashboardPage() {
    const { data: stats, isLoading, isError, refetch } = usePlatformStats();
    const user = useAuthStore((state) => state.user);
    const plans = usePlanMembers();
    const revenue = useRevenue("month", currentReportMonth());
    const platform = stats as { totalUsers?: number; totalCourses?: number; totalEnrollments?: number } | undefined;
    const number = (value?: number) => (value ?? 0).toLocaleString();

    return (
        <div className={cn("learning-surface", styles.page)}>
            <div className={styles.welcome}>
                <h1>Welcome back{user?.firstName ? `, ${user.firstName}` : ""}</h1>
                <button
                    type="button"
                    className={styles.link}
                    style={{ minHeight: 32 }}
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
                    <Download aria-hidden="true" />Export CSV
                </button>
            </div>

            {isError ? <p role="alert" className="mb-4 rounded-xl border border-[var(--sh-line)] p-4 text-sm text-[var(--sh-risk)]">The totals could not be loaded. <button type="button" className="underline" onClick={() => void refetch()}>Try again</button></p> : (
                <StatRow label="Platform totals" loading={isLoading} items={[
                    { label: "Total users", value: number(platform?.totalUsers), icon: Users, tone: TONES.gold },
                    { label: "Total enrolments", value: number(platform?.totalEnrollments), icon: GraduationCap, tone: TONES.green },
                    { label: "Published modules", value: number(platform?.totalCourses), icon: BookOpen, tone: TONES.amber },
                    { label: "Members on plans", value: number(plans.data?.totalMembers), icon: UserRound, tone: TONES.ink },
                ]} />
            )}

            <div className={styles.columns}>
                <div className={styles.stack}>
                    <TopModulesCard />
                    <ModuleBreakdownCard />
                </div>
                <div className={styles.stack}>
                    <RecentActivity />
                    <MembershipOverviewCard totalUsers={platform?.totalUsers ?? 0} />
                </div>
            </div>

            <div className={styles.reports}>
                <RevenueCard />
                <PlanMembersCard />
                <DailyPaymentsCard />
                <MonthlyPaymentsCard />
            </div>
        </div>
    );
}
