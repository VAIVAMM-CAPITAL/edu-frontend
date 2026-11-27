"use client";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, Mail, Maximize2, Minus, Plus, Printer, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/page-loader";
import { LearningPageHeader, LearningSurface, Panel } from "@/components/learning/learning-surface";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";
import { InvoiceDocument, INVOICE_PAPER_WIDTH, type InvoiceDocumentData } from "./invoice-document";
import styles from "./invoice-viewer.module.css";

/** Native invoice document. The same owner/admin API authorizes both JSON and PDF. */
export function InvoicePdfViewer({ paymentId, backHref, backLabel }: { paymentId: string; backHref: string; backLabel: string }) {
    const user = useAuthStore(state => state.user);
    const [sending, setSending] = useState(false);
    const [zoom, setZoom] = useState<number | "auto" | "fit">("auto");
    const [availableWidth, setAvailableWidth] = useState(0);
    const [paperHeight, setPaperHeight] = useState(1123);
    const viewport = useRef<HTMLDivElement>(null);
    const paper = useRef<HTMLDivElement>(null);
    const downloads = useRef(new Map<string, number>());
    useEffect(() => () => {
        for (const [url, timer] of downloads.current) { window.clearTimeout(timer); URL.revokeObjectURL(url); }
        downloads.current.clear();
    }, []);
    const invoice = useQuery({
        queryKey: ["invoice-document", paymentId, user?.id, user?.role], enabled: !!user, retry: false, staleTime: 0,
        queryFn: async () => {
            try { return (await apiClient.get<{ invoice: InvoiceDocumentData }>(`/payments/${encodeURIComponent(paymentId)}/invoice`)).data.invoice; }
            catch (error) { if ((error as { response?: { status?: number } }).response?.status === 404) return null; throw error; }
        },
    });
    const pdf = useQuery({
        queryKey: ["invoice-pdf", paymentId, user?.id, user?.role], enabled: false, retry: false, staleTime: 0,
        queryFn: async () => {
            const response = await apiClient.get<Blob>(`/payments/${encodeURIComponent(paymentId)}/invoice/pdf`, { responseType: "blob" });
            const disposition = String(response.headers["content-disposition"] ?? "");
            const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "Phantom-King-invoice.pdf";
            return { blob: new Blob([response.data], { type: "application/pdf" }), filename };
        },
    });

    useEffect(() => { setZoom("auto"); setAvailableWidth(0); }, [paymentId, user?.id, user?.role]);
    useEffect(() => {
        if (!invoice.data || !viewport.current || !paper.current) return;
        const update = () => {
            if (!viewport.current || !paper.current) return;
            const computed = getComputedStyle(viewport.current);
            setAvailableWidth(Math.max(1, viewport.current.clientWidth - parseFloat(computed.paddingLeft) - parseFloat(computed.paddingRight)));
            setPaperHeight(paper.current.offsetHeight);
        };
        const observer = new ResizeObserver(update);
        observer.observe(viewport.current); observer.observe(paper.current); update();
        return () => observer.disconnect();
    }, [invoice.data]);
    useEffect(() => {
        if (!invoice.data) return;
        document.body.dataset.invoiceViewerActive = "true";
        return () => { delete document.body.dataset.invoiceViewerActive; };
    }, [invoice.data]);

    const fitScale = Math.max(0.1, Math.min(2, availableWidth / INVOICE_PAPER_WIDTH));
    const scale = typeof zoom === "number" ? zoom : availableWidth ? (zoom === "fit" ? fitScale : Math.min(1, fitScale)) : 1;
    const changeZoom = (step: number) => setZoom(Math.min(2, Math.max(0.25, Math.round((scale + step) * 100) / 100)));
    const ready = !!invoice.data;
    const download = async () => {
        try {
            const result = pdf.data ?? (await pdf.refetch()).data;
            if (!result) throw Error("PDF unavailable");
            const url = URL.createObjectURL(result.blob);
            const anchor = document.createElement("a"); anchor.href = url; anchor.download = result.filename;
            document.body.appendChild(anchor); anchor.click(); anchor.remove();
            downloads.current.set(url, window.setTimeout(() => { URL.revokeObjectURL(url); downloads.current.delete(url); }, 30000));
        } catch { toast.error("Could not download the invoice. Please try again."); }
    };
    const print = async () => {
        try { await document.fonts.ready; window.print(); }
        catch { toast.error("Printing could not start. Please try again."); }
    };
    const emailInvoice = async () => {
        if (sending) return;
        setSending(true);
        try {
            const { data } = await apiClient.post<{ sent: number; configurationRequired: boolean }>(`/payments/${encodeURIComponent(paymentId)}/invoice/email`);
            if (data.sent) toast.success("Invoice emailed to the buyer's account address.");
            else toast.message(data.configurationRequired ? "The invoice is saved. Email delivery is waiting for sender configuration." : "Invoice queued for delivery to the buyer.");
        } catch (error) { toast.error((error as { response?: { data?: { message?: string } } })?.response?.data?.message || "Could not email the invoice. Please try again."); }
        finally { setSending(false); }
    };

    return <LearningSurface width="full">
        <LearningPageHeader eyebrow="Payments" title="Paid invoice" />
        <div className={styles.toolbar} role="toolbar" aria-label="Invoice actions">
            <Button asChild variant="ghost"><Link href={backHref}>{backLabel}</Link></Button>
            <div className={styles.zoomControls} role="group" aria-label="Invoice zoom">
                <Button variant="ghost" size="icon" aria-label="Zoom out" disabled={!ready || scale <= 0.25} onClick={() => changeZoom(-0.1)}><Minus className="h-4 w-4" aria-hidden="true" /></Button>
                <output className={styles.zoomValue} aria-live="polite" aria-label="Zoom level">{Math.round(scale * 100)}%</output>
                <Button variant="ghost" size="icon" aria-label="Zoom in" disabled={!ready || scale >= 2} onClick={() => changeZoom(0.1)}><Plus className="h-4 w-4" aria-hidden="true" /></Button>
            </div>
            <Button variant="outline" className="gap-2" disabled={!ready} aria-pressed={zoom === "fit"} onClick={() => setZoom("fit")}><Maximize2 className="h-4 w-4" aria-hidden="true" />Fit to width</Button>
            <Button variant="outline" className="gap-2" disabled={!ready} onClick={() => void print()}><Printer className="h-4 w-4" aria-hidden="true" />Print</Button>
            <Button className="gap-2" disabled={!ready || pdf.isFetching} onClick={() => void download()}>{pdf.isFetching ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}{pdf.isFetching ? "Preparing…" : "Download PDF"}</Button>
            <Button variant="outline" className="gap-2" disabled={!ready || sending} onClick={() => void emailInvoice()}><Mail className="h-4 w-4" aria-hidden="true" />{sending ? "Sending…" : "Email invoice"}</Button>
        </div>
        {invoice.isLoading ? <PageLoader variant="section" label="Preparing your invoice" />
            : invoice.isError ? <Panel className="space-y-3 p-6"><p role="alert">The invoice could not be loaded.</p><Button variant="outline" className="gap-2" onClick={() => void invoice.refetch()}><RefreshCw className="h-4 w-4" aria-hidden="true" />Try again</Button></Panel>
            : !invoice.data ? <Panel className="p-6"><p>No paid invoice was found for this payment. Invoices are issued for completed payments.</p><Link href={backHref} className="mt-3 inline-block underline">{backLabel}</Link></Panel>
            : <>
                <div ref={viewport} className={styles.viewer} role="region" aria-label="Invoice document viewer" tabIndex={0} data-testid="invoice-viewer">
                    <div className={styles.stage} style={{ width: INVOICE_PAPER_WIDTH * scale, height: paperHeight * scale, visibility: availableWidth ? "visible" : "hidden" }}>
                        <div ref={paper} role="document" aria-label={invoice.data.invoiceNumber || "Paid invoice"} className={`${styles.paper} ${styles.screenPaper}`} style={{ transform: `scale(${scale})` }} data-testid="invoice-document"><InvoiceDocument invoice={invoice.data} /></div>
                    </div>
                </div>
                {typeof document !== "undefined" && createPortal(<div className={styles.printRoot} data-invoice-print-root=""><div className={styles.paper}><InvoiceDocument invoice={invoice.data} /></div></div>, document.body)}
            </>}
    </LearningSurface>;
}
