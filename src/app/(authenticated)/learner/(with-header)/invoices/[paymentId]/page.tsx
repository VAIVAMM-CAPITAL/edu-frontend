"use client";
import { use } from "react";
import { InvoicePdfViewer } from "@/features/payments/components/invoice-pdf-viewer";

/** The learner's paid invoice, as the Phantom King PDF. */
export default function InvoicePage({ params }: { params: Promise<{ paymentId: string }> }) {
    const { paymentId } = use(params);
    return <InvoicePdfViewer paymentId={paymentId} backHref="/learner/payments" backLabel="My payments" />;
}
