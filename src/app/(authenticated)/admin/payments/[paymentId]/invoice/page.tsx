"use client";
import { use } from "react";
import { InvoicePdfViewer } from "@/features/payments/components/invoice-pdf-viewer";

/** Admin: any learner's paid invoice, as the Phantom King PDF. */
export default function AdminInvoicePage({ params }: { params: Promise<{ paymentId: string }> }) {
    const { paymentId } = use(params);
    return <InvoicePdfViewer paymentId={paymentId} backHref="/admin/payments" backLabel="All payments" />;
}
