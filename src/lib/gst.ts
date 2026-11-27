/** GST contained in a GST-inclusive payment, as returned by the API. */
export interface GstBreakdown {
    /** False for qualifying zero-rated exports. */
    applies: boolean;
    treatment?: "INTRA_STATE" | "INTER_STATE" | "ZERO_RATED_EXPORT";
    ratePercent: number;
    sac: string;
    taxableValue: string;
    cgst: string;
    sgst: string;
    igst: string;
    totalGst: string;
    total: string;
}

/** Shown next to Indian prices: they already include GST. */
export const GST_INCLUSIVE_NOTE = "Inclusive of GST";
export const isGstMarket = (currency: string | null | undefined) => (currency ?? "").toUpperCase() === "INR";
