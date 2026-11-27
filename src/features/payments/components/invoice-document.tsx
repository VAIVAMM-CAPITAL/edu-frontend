import Image from "next/image";
import type { GstBreakdown } from "@/lib/gst";
import styles from "./invoice-viewer.module.css";

export interface InvoiceDocumentData {
    seller: { name: string; legalName?: string; tagline: string; website: string; gstin?: string | null; address?: string | null; state?: string | null; stateCode?: string | null };
    documentTitle?: string;
    placeOfSupply?: string;
    invoiceNumber: string | null;
    paidAt: string;
    billedToName: string | null;
    billedToAddress?: string | null;
    billedToState?: string | null;
    billedToCountry?: string | null;
    billingDetailsIncomplete?: boolean;
    email: string;
    accountId: string | null;
    currency: string;
    items: Array<{ lineId?: string; name: string; kind: string; modules: string[]; originalAmount: string; discountAmount: string; upgradeCredit: string; couponCode: string | null; amount: string; gst?: GstBreakdown }>;
    originalAmount: string;
    discountAmount: string;
    upgradeCredit: string;
    amount: string;
    paymentMethod: string;
    transactionReference: string | null;
    accessTerm: string;
    gst?: GstBreakdown;
}

export const INVOICE_PAPER_WIDTH = 794;
const kinds: Record<string, string> = { MODULE: "Module", SUBMODULE: "Submodule", PLAN: "Membership plan", PLAN_UPGRADE: "Plan upgrade" };

export function invoiceMoney(value: string, currency: string) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "—";
    try { return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(number); }
    catch { return `${currency} ${number.toFixed(2)}`; }
}

/** The server's paid invoice snapshot rendered as selectable, accessible HTML. */
export function InvoiceDocument({ invoice }: { invoice: InvoiceDocumentData }) {
    const money = (value: string) => invoiceMoney(value, invoice.currency);
    const paid = new Date(invoice.paidAt);
    const paidAt = Number.isNaN(paid.getTime()) ? invoice.paidAt : `${new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(paid)} UTC`;
    const gst = invoice.gst;
    return <>
        <header className={styles.documentHeader}>
            <div className={styles.brand}><Image src="/brand/phantom-king-crown-2026.png" alt="Phantom King" width={58} height={58} unoptimized /><div><strong>PHANTOM KING</strong><span>{invoice.seller.tagline}</span><span>{invoice.seller.website.replace(/^https?:\/\//, "")}</span></div></div>
            <div className={styles.documentIdentity}><h2>{invoice.documentTitle || "PAID INVOICE"}</h2><span className={styles.paidBadge}>Paid</span><p>{invoice.invoiceNumber || "Invoice"}</p><time dateTime={invoice.paidAt}>{paidAt}</time></div>
        </header>
        <div className={styles.parties}>
            <section><h3>Seller</h3><strong>{invoice.seller.legalName || invoice.seller.name}</strong>{invoice.seller.address && <p>{invoice.seller.address}</p>}{invoice.seller.gstin && <p>GSTIN {invoice.seller.gstin}</p>}{invoice.seller.state && <p>{invoice.seller.state}{invoice.seller.stateCode ? ` (${invoice.seller.stateCode})` : ""}</p>}</section>
            <section><h3>Billed to</h3><strong>{invoice.billedToName || "Learner"}</strong><p>{invoice.email}</p>{invoice.billedToAddress && <p>{invoice.billedToAddress}</p>}{invoice.billedToState && <p>{invoice.billedToState}</p>}{invoice.billedToCountry && <p>{invoice.billedToCountry}</p>}{invoice.billingDetailsIncomplete && <p>Billing details incomplete. Update your profile.</p>}{invoice.accountId && <p>Account ID {invoice.accountId}</p>}</section>
            <section><h3>Payment</h3><strong>{invoice.paymentMethod}</strong>{invoice.transactionReference && <p>Ref {invoice.transactionReference}</p>}</section>
        </div>
        <div className={styles.taxNote}>{invoice.placeOfSupply && <span>Place of supply: {invoice.placeOfSupply}</span>}<span>Amounts in {invoice.currency}{gst?.applies ? " · Inclusive of GST" : ""}</span></div>
        <table className={styles.items}>
            <caption className={styles.srOnly}>Purchased items and amounts paid in {invoice.currency}</caption>
            <thead><tr><th scope="col">Purchased item</th><th scope="col">Price</th><th scope="col">Discount / credit</th><th scope="col">Paid</th></tr></thead>
            <tbody>{invoice.items.map((item, index) => <tr key={item.lineId ?? `${invoice.invoiceNumber}:${item.kind}:${item.name}:${index}`}>
                <td><span className={styles.itemKind}>{index + 1}. {kinds[item.kind] || "Learning access"}{item.gst?.applies ? ` · SAC ${item.gst.sac}` : ""}</span><strong>{item.name}</strong>{item.modules?.length > 0 && <p className={styles.itemNote}>Includes: {item.modules.join(" · ")}</p>}{item.couponCode && <p className={styles.itemNote}>Coupon: {item.couponCode}</p>}{Number(item.discountAmount) > 0 && <p className={styles.itemNote}>Coupon discount: −{money(item.discountAmount)}</p>}{Number(item.upgradeCredit) > 0 && <p className={styles.itemNote}>Prior payment credit: −{money(item.upgradeCredit)}</p>}{item.gst?.applies && <p className={styles.itemNote}>Taxable: {money(item.gst.taxableValue)}{(item.gst.treatment === "INTER_STATE" || Number(item.gst.igst) > 0) ? ` · IGST ${item.gst.ratePercent}%: ${money(item.gst.igst)}` : ` · CGST ${item.gst.ratePercent / 2}%: ${money(item.gst.cgst)} · SGST ${item.gst.ratePercent / 2}%: ${money(item.gst.sgst)}`}</p>}</td>
                <td>{money(item.originalAmount)}</td><td>{Number(item.discountAmount) > 0 ? <span>−{money(item.discountAmount)}</span> : null}{Number(item.upgradeCredit) > 0 ? <span>−{money(item.upgradeCredit)}</span> : null}{Number(item.discountAmount) <= 0 && Number(item.upgradeCredit) <= 0 ? "—" : null}</td><td className={styles.paidAmount}>{money(item.amount)}</td>
            </tr>)}</tbody>
        </table>
        <dl className={styles.totals}>
            <div><dt>Subtotal</dt><dd>{money(invoice.originalAmount)}</dd></div>
            {Number(invoice.discountAmount) > 0 && <div><dt>Coupon discount</dt><dd>−{money(invoice.discountAmount)}</dd></div>}
            {Number(invoice.upgradeCredit) > 0 && <div><dt>Credit for earlier payments</dt><dd>−{money(invoice.upgradeCredit)}</dd></div>}
            {gst?.applies && <><div><dt>Taxable value</dt><dd>{money(gst.taxableValue)}</dd></div>{Number(gst.cgst) > 0 && <div><dt>CGST @ {gst.ratePercent / 2}%</dt><dd>{money(gst.cgst)}</dd></div>}{Number(gst.sgst) > 0 && <div><dt>SGST @ {gst.ratePercent / 2}%</dt><dd>{money(gst.sgst)}</dd></div>}{Number(gst.igst) > 0 && <div><dt>IGST @ {gst.ratePercent}%</dt><dd>{money(gst.igst)}</dd></div>}</>}
            {gst?.treatment === "ZERO_RATED_EXPORT" && <><div><dt>Zero-rated value</dt><dd>{money(gst.taxableValue)}</dd></div><div><dt>GST (zero-rated export)</dt><dd>{money("0.00")}</dd></div></>}
            <div className={styles.grandTotal}><dt>Total paid{gst?.applies ? " (incl. GST)" : ""}</dt><dd>{money(invoice.amount)}</dd></div>
        </dl>
        <footer className={styles.documentFooter}><strong>{invoice.accessTerm === "LIFETIME" ? "Lifetime access · One-time payment" : invoice.accessTerm}</strong><p>No monthly or recurring charges. This is a computer-generated invoice. Quote the invoice number and your Account ID when contacting support.</p><span>Phantom King · Global Trading Intelligence</span></footer>
    </>;
}
