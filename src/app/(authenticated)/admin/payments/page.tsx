"use client";

import Link from "next/link";
import { useState } from "react";
import { CreditCard, Download, Search } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LearningPageHeader, LearningSurface, Panel } from "@/components/learning/learning-surface";
import { OpsList, ResultCount, type OpsColumn } from "@/components/learning/ops-list";
import { StatusPill, type StatusTone } from "@/components/learning/status-pill";
import { sentenceCaseEnum } from "@/components/learning/format";
import { usePayments } from "@/features/payments/hooks/use-payments";
import type { Payment } from "@/features/payments/api/payments.api";
import { useDebounce } from "@/hooks/use-debounce";
import { formatMoney, getMarket } from "@/lib/market";
import { exportToCSV } from "@/lib/utils/export";

function buyer(payment: Payment) {
  return [payment.userFirstName, payment.userLastName].filter(Boolean).join(" ").trim() || payment.userEmail || "Deleted account";
}
/** What was bought: a module, a plan, or an upgrade from one plan to another. */
function itemLabel(payment: Payment) {
  if (payment.itemType === "PLAN" || payment.planId) {
    const plan = payment.planName || payment.courseTitle?.replace(/ plan$/, "") || "Membership plan";
    return payment.upgradedFromPlanName ? `Upgraded from ${payment.upgradedFromPlanName} to ${plan}` : `${plan} plan`;
  }
  return payment.courseTitle || "Module unavailable";
}
function PlanBadge({ name }: { name?: string | null }) {
  if (!name) return null;
  return <span className="mt-1 inline-flex items-center rounded-full border border-[var(--ls-accent)] bg-[var(--ls-accent-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ls-accent-ink)]">{name} member</span>;
}
function tone(status: string): StatusTone {
  return status === "COMPLETED" ? "ok" : status === "PENDING" ? "warn" : status === "CANCELLED" ? "neutral" : "risk";
}
function date(value?: string) {
  if (!value) return "Not recorded";
  return new Date(value).toLocaleString(undefined, { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short" });
}
function Detail({ label, value }: { label: string; value?: string | null }) {
  return <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-all text-sm font-medium">{value || "Not recorded"}</dd></div>;
}

export default function PaymentManagementPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const debouncedSearch = useDebounce(search, 400);
  const { data, isLoading, isError, isFetching, refetch } = usePayments({ filters: { search: debouncedSearch || undefined, page, limit: 25 } });
  const payments = data?.data ?? [];
  const selected = payments.find(payment => payment.paymentId === selectedId);
  const pagination = data?.pagination;
  const columns: OpsColumn<Payment>[] = [
    { key: "buyer", header: "Buyer", primary: true, cell: p => <span className="block min-w-40"><span className="font-medium">{buyer(p)}</span><span className="block text-xs text-[var(--ls-ink-quiet)]">{p.userPublicId ? `${p.userPublicId} · ` : ""}{p.userEmail || "Email unavailable"}</span><PlanBadge name={p.userCurrentPlan} /></span> },
    { key: "module", header: "Item", cell: p => <span className="block max-w-64 whitespace-normal">{itemLabel(p)}{p.upgradedFromPlanName && Number(p.upgradeCredit || 0) > 0 && <span className="mt-0.5 block text-xs text-[var(--ls-ink-quiet)]">{formatMoney(p.upgradeCredit || 0, p.currency)} credit from earlier payments</span>}</span> },
    { key: "amount", header: "Amount", numeric: true, cell: p => <span className="inline-flex flex-col items-end">{formatMoney(p.amount, p.currency)}{p.gst?.applies && Number(p.gst.totalGst) > 0 && <span className="text-[11px] font-normal text-[var(--ls-ink-quiet)]">incl. GST {formatMoney(p.gst.totalGst, p.currency)}</span>}</span> },
    { key: "coupon", header: "Coupon / savings", cell: p => <div className="space-y-1 whitespace-normal text-xs">{p.couponCode ? <><span className="font-mono font-medium">{p.couponCode}</span><span className="block text-[var(--ls-ok)]">{p.couponDiscountType === "PERCENTAGE" && p.couponDiscountValue ? `${Number(p.couponDiscountValue)}% · ` : ""}{formatMoney(p.discountAmount || 0, p.currency)} saved</span></> : <span>{Number(p.discountAmount || 0) > 0 ? `Code not recorded · ${formatMoney(p.discountAmount || 0, p.currency)} saved` : "No coupon"}</span>}</div> },
    { key: "transaction", header: "Transaction", cell: p => <div className="max-w-56"><StatusPill tone="neutral">{sentenceCaseEnum(p.gateway)}</StatusPill><span className="mt-1 block truncate font-mono text-xs" title={p.gatewayPaymentId || p.gatewayId || p.paymentId}>{p.gatewayPaymentId || p.gatewayId || p.paymentId}</span></div> },
    { key: "status", header: "Status", badge: true, cell: p => <StatusPill tone={tone(p.status)}>{sentenceCaseEnum(p.status)}</StatusPill> },
    { key: "created", header: "Created", cell: p => <span className="text-xs">{date(p.createdAt)}</span> },
  ];
  const exportPage = () => {
    if (!payments.length) { toast.warning("No payments on this page to export"); return; }
    exportToCSV(payments.map(p => ({
      "Payment ID": p.paymentId, "Account ID": p.userPublicId ?? "", "Internal user ID": p.userId ?? "", "Buyer name": buyer(p), Email: p.userEmail ?? "",
      Item: itemLabel(p), "Item type": p.itemType ?? "", Plan: p.planName ?? "", "Upgraded from plan": p.upgradedFromPlanName ?? "", "Buyer's current plan": p.userCurrentPlan ?? "", "Module ID": p.courseId ?? "", Amount: Number(p.amount).toFixed(2), Currency: p.currency,
      "Taxable value": p.gst?.applies ? p.gst.taxableValue : "", "CGST": p.gst?.applies ? p.gst.cgst : "", "SGST": p.gst?.applies ? p.gst.sgst : "", "IGST": p.gst?.applies ? p.gst.igst : "", "Total GST": p.gst?.applies ? p.gst.totalGst : "", "GST rate %": p.gst?.applies ? p.gst.ratePercent : "", "SAC": p.gst?.applies ? p.gst.sac : "",
      "Original amount": p.originalAmount ?? "", Discount: p.discountAmount ?? "", "Prior payment credit": p.upgradeCredit ?? "", "Invoice": p.invoiceNumber ?? "", "Invoice email status": p.invoiceEmailStatus ?? "", "Coupon code": p.couponCode ?? "", "Coupon discount type": p.couponDiscountType ?? "", "Coupon discount value": p.couponDiscountValue ?? "", Country: p.market ?? "",
      Gateway: p.gateway, "Checkout / order ID": p.gatewayId ?? "", "Gateway transaction ID": p.gatewayPaymentId ?? "", Status: p.status,
      "Created (UTC)": new Date(p.createdAt).toISOString(), "Last updated (UTC)": p.updatedAt ? new Date(p.updatedAt).toISOString() : "",
    })).map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, typeof value === "string" && /^[\s]*[=+@-]/.test(value) ? "'" + value : value]))), "payments_page_" + page);
    toast.success("Current payment page exported");
  };
  return (
    <LearningSurface width="wide">
      <LearningPageHeader title="Payment management" description="Buyer, module and gateway transaction records. One row per module payment; dates include your browser’s time zone."
        actions={<Button variant="outline" onClick={exportPage}><Download className="mr-2 h-4 w-4" aria-hidden="true" />Export page (CSV)</Button>} />
      <div className="space-y-4">
        <Panel className="p-4"><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={search} maxLength={200} onChange={event => { setSearch(event.target.value); setPage(1); }} className="pl-9"
            aria-label="Search buyer, email, module or transaction" placeholder="Search buyer, email, module or transaction…" /></div></Panel>
        <ResultCount isLoading={isLoading} shown={payments.length} total={pagination?.total ?? payments.length} noun="payment" />
        {isLoading ? <div className="space-y-3">{[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-20" />)}</div>
          : isError ? <Panel className="space-y-3 p-5"><p role="alert">Payments could not be loaded.</p><Button onClick={() => void refetch()}>Try again</Button></Panel>
          : !payments.length ? <Panel><EmptyState title="No payments found" description="Try another buyer, module or transaction reference." icon={<CreditCard className="h-12 w-12" />} /></Panel>
          : <OpsList caption="Module payment records" breakpoint="lg" rows={payments} columns={columns} getRowKey={p => p.paymentId} isFetching={isFetching}
            renderActions={p => <Button size="sm" variant="outline" onClick={() => setSelectedId(p.paymentId)}>View details<span className="sr-only"> for {buyer(p)}, {itemLabel(p)}</span></Button>} />}
        {(pagination?.totalPages ?? 0) > 1 && <nav aria-label="Payment pages" className="flex items-center justify-between gap-4">
          <Button variant="outline" disabled={page === 1 || isFetching} onClick={() => setPage(current => current - 1)}>Previous</Button>
          <span className="text-sm">Page {page} of {pagination?.totalPages}</span>
          <Button variant="outline" disabled={page >= (pagination?.totalPages ?? 1) || isFetching} onClick={() => setPage(current => current + 1)}>Next</Button>
        </nav>}
      </div>
      <Dialog open={!!selected} onOpenChange={open => { if (!open) setSelectedId(null); }}>
        <DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader><DialogTitle>Payment details</DialogTitle><DialogDescription>Buyer, purchased modules and transaction references.</DialogDescription></DialogHeader>
          {selected && <div className="space-y-6">
            <div className="flex items-center justify-between gap-3"><span className="text-2xl font-semibold">{formatMoney(selected.amount, selected.currency)}</span><StatusPill tone={tone(selected.status)}>{sentenceCaseEnum(selected.status)}</StatusPill></div>
            <section className="space-y-4 rounded-lg border border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] p-4" aria-label="Coupon and payment breakdown">
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Coupon &amp; savings</h3><StatusPill tone={Number(selected.discountAmount || 0) > 0 ? "ok" : "neutral"}>{selected.couponCode || (Number(selected.discountAmount || 0) > 0 ? "Code not recorded" : "No coupon used")}</StatusPill></div>
              {selected.couponDiscountType === "PERCENTAGE" && selected.couponDiscountValue && <p className="text-sm font-semibold text-[var(--ls-ok)]">{Number(selected.couponDiscountValue)}% coupon discount</p>}
              <dl className="grid gap-4 sm:grid-cols-2"><Detail label="Original amount" value={selected.originalAmount != null ? formatMoney(selected.originalAmount, selected.currency) : null} /><Detail label="Discount given" value={formatMoney(selected.discountAmount || 0, selected.currency)} /><Detail label="Prior payment credit" value={formatMoney(selected.upgradeCredit || 0, selected.currency)} /><Detail label="Final payment amount" value={formatMoney(selected.amount, selected.currency)} /></dl>
            </section>
            {selected.gst && <section className="space-y-3 rounded-lg border p-4" data-testid="gst-breakdown">
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">GST breakdown</h3><StatusPill tone={selected.gst.applies ? "accent" : "neutral"}>{selected.gst.applies ? `GST inclusive · ${selected.gst.ratePercent}% · SAC ${selected.gst.sac}` : "Export of services · no GST"}</StatusPill></div>
              {selected.gst.applies ? <dl className="grid gap-4 sm:grid-cols-3"><Detail label="Taxable value" value={formatMoney(selected.gst.taxableValue, selected.currency)} />{Number(selected.gst.igst) > 0 ? <Detail label={`IGST @ ${selected.gst.ratePercent}%`} value={formatMoney(selected.gst.igst, selected.currency)} /> : <><Detail label={`CGST @ ${selected.gst.ratePercent / 2}%`} value={formatMoney(selected.gst.cgst, selected.currency)} /><Detail label={`SGST @ ${selected.gst.ratePercent / 2}%`} value={formatMoney(selected.gst.sgst, selected.currency)} /></>}<Detail label="Total GST" value={formatMoney(selected.gst.totalGst, selected.currency)} /><Detail label="Total paid (incl. GST)" value={formatMoney(selected.gst.total, selected.currency)} /></dl> : <p className="text-sm text-muted-foreground">Paid in {selected.currency} from outside India: GST is not charged on export of services.</p>}
            </section>}
            {selected.status === "COMPLETED" && <div className="flex flex-wrap items-center gap-3"><Button asChild variant="outline"><Link href={`/admin/payments/${encodeURIComponent(selected.paymentId)}/invoice`}>View invoice (PDF)</Link></Button><span className="text-xs text-muted-foreground">Invoice email: {selected.invoiceEmailStatus || "Not recorded"}</span></div>}
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail label="Buyer" value={buyer(selected)} /><Detail label="Email" value={selected.userEmail} />
              <Detail label="Account ID" value={selected.userPublicId} /><Detail label="Purchase country" value={selected.market ? getMarket(selected.market).name : null} />
              <Detail label="Item" value={itemLabel(selected)} />{selected.planId ? <><Detail label="Plan" value={selected.planName} /><Detail label="Upgraded from" value={selected.upgradedFromPlanName ?? "New membership (no earlier plan)"} /></> : <Detail label="Module ID" value={selected.courseId} />}<Detail label="Buyer's current plan" value={selected.userCurrentPlan ?? "No plan"} />
              <Detail label="Gateway" value={sentenceCaseEnum(selected.gateway)} /><Detail label="Currency" value={selected.currency} />
              <Detail label="Payment record ID" value={selected.paymentId} /><Detail label="Checkout / order ID" value={selected.gatewayId} />
              <Detail label="Gateway transaction ID" value={selected.gatewayPaymentId} />
              <Detail label="Created" value={date(selected.createdAt)} /><Detail label="Last updated" value={date(selected.updatedAt)} />
            </dl>
            {!!selected.orderItems?.length && <section className="space-y-3 border-t pt-4" aria-label="Modules in this checkout"><h3 className="font-semibold">Modules in this checkout</h3>
              <ul className="divide-y">{selected.orderItems.map(item => <li key={item.paymentId} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="flex-1 text-sm">{item.courseTitle || "Module unavailable"}{item.couponCode && <span className="mt-1 block text-xs text-[var(--ls-ok)]">{item.couponCode}{item.couponDiscountType === "PERCENTAGE" && item.couponDiscountValue ? ` · ${Number(item.couponDiscountValue)}% off` : ""} · {formatMoney(item.discountAmount || 0, item.currency)} saved</span>}</span><span className="text-sm font-medium">{formatMoney(item.amount, item.currency)}</span><StatusPill tone={tone(item.status)}>{sentenceCaseEnum(item.status)}</StatusPill></li>)}</ul>
            </section>}
          </div>}
        </DialogContent>
      </Dialog>
    </LearningSurface>
  );
}
