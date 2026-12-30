import type { StatusTone } from "@/components/learning/status-pill";
import { sentenceCaseEnum } from "@/components/learning/format";

/**
 * A payment that was not paid is "Failed", whether the bank declined it, the
 * buyer left the payment page, or its payment window closed: one word everywhere.
 */
const UNPAID = new Set(["FAILED", "CANCELLED"]);

export function paymentStatusLabel(status: string): string {
    return UNPAID.has(status) ? "Failed" : sentenceCaseEnum(status);
}

export function paymentStatusTone(status: string): StatusTone {
    if (status === "COMPLETED") return "ok";
    if (status === "PENDING") return "warn";
    return "risk";
}
