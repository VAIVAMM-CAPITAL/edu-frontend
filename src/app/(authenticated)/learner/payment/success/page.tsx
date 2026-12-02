"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Loader2, XCircle } from "lucide-react";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import { LearningSurface, Panel } from "@/components/learning/learning-surface";
import { ConfirmedPurchase } from "@/features/payments/components/confirmed-purchase";
import { useVerifyPayment } from "@/features/payments/hooks/use-payments";

/** A payment the gateway has not confirmed yet is re-checked this many times, 3 s apart. */
const PENDING_RETRIES = 10;

function prefersReducedMotion() {
    return (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
}

function PaymentSuccessContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    // Stripe returns with sessionId; Razorpay (India) with the payment IDs.
    const sessionId = searchParams.get("sessionId");
    const paymentIdsParam = searchParams.get("paymentIds") || searchParams.get("paymentId");
    const verifyInput = useMemo(
        () =>
            sessionId
                ? { sessionId }
                : paymentIdsParam
                  ? { paymentIds: paymentIdsParam.split(",").filter(Boolean).slice(0, 20) }
                  : null,
        [sessionId, paymentIdsParam],
    );
    const { mutate: verifyPayment, isPending: requestPending, isSuccess: requestOk, isError, error, data } = useVerifyPayment();
    const [attempts, setAttempts] = useState(0);
    const awaitingGateway = requestOk && data?.status === "PENDING";
    const isSuccess = requestOk && data?.success === true && data?.status === "COMPLETED";
    const verificationRejected = requestOk && data?.success === false && !awaitingGateway;
    const stillConfirming = awaitingGateway && attempts >= PENDING_RETRIES;
    const isPending = requestPending || (awaitingGateway && !stillConfirming);

    useEffect(() => {
        if (verifyInput) {
            verifyPayment(verifyInput);
        }
    }, [verifyInput, verifyPayment]);

    // The gateway may confirm a few seconds after the buyer returns: check again.
    useEffect(() => {
        if (!awaitingGateway || attempts >= PENDING_RETRIES || !verifyInput) return;
        const timer = setTimeout(() => {
            setAttempts((count) => count + 1);
            verifyPayment(verifyInput);
        }, 3000);
        return () => clearTimeout(timer);
    }, [awaitingGateway, attempts, verifyInput, verifyPayment]);

    useEffect(() => {
        if (!isSuccess) return;

        // One celebratory burst, skipped entirely for reduced-motion users.
        let confettiInterval: ReturnType<typeof setInterval> | null = null;
        if (!prefersReducedMotion()) {
            const duration = 3 * 1000;
            const animationEnd = Date.now() + duration;
            const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };
            const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;
            confettiInterval = setInterval(() => {
                const timeLeft = animationEnd - Date.now();
                if (timeLeft <= 0) {
                    if (confettiInterval) clearInterval(confettiInterval);
                    return;
                }
                const particleCount = 50 * (timeLeft / duration);
                confetti({
                    ...defaults,
                    particleCount,
                    origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
                });
                confetti({
                    ...defaults,
                    particleCount,
                    origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
                });
            }, 250);
        }

        return () => {
            if (confettiInterval) clearInterval(confettiInterval);
        };
    }, [isSuccess]);

    if (!verifyInput) {
        return (
            <LearningSurface>
                <Panel className="mx-auto max-w-lg p-4 text-center">
                    <XCircle
                        aria-hidden="true"
                        className="mx-auto mb-4 h-12 w-12 text-[var(--ls-risk)]"
                    />
                    <h1 className="text-xl font-semibold text-[var(--ls-ink)]">Invalid session</h1>
                    <p className="mt-2 text-sm text-[var(--ls-ink-quiet)]">
                        No payment session ID found. Please verify your payment source.
                    </p>
                    <Button
                        onClick={() => router.push("/learner/dashboard")}
                        size="lg"
                        className="mt-4 w-full"
                    >
                        Go to Dashboard
                    </Button>
                </Panel>
            </LearningSurface>
        );
    }

    return (
        <LearningSurface>
            <Panel className="mx-auto max-w-lg p-4 text-center">
                {isPending ? (
                    <div aria-live="polite">
                        <Loader2
                            aria-hidden="true"
                            className="mx-auto mb-4 h-10 w-10 animate-spin text-[var(--ls-accent)]"
                        />
                        <h1 className="text-xl font-semibold text-[var(--ls-ink)]">
                            Verifying payment
                        </h1>
                        <p className="mt-2 text-sm text-[var(--ls-ink-quiet)]">
                            Securing your enrollment...
                        </p>
                    </div>
                ) : null}

                {isSuccess ? (
                    <div aria-live="polite">
                        <Image
                            src="/illustrations/stripe_payments.svg"
                            width={200}
                            height={160}
                            alt=""
                            className="mx-auto mb-4"
                        />
                        <h1 className="text-2xl font-semibold text-[var(--ls-ink)]">
                            Payment successful
                        </h1>
                        <p className="mt-2 text-sm text-[var(--ls-ink-quiet)]">
                            You&apos;re all set. Your enrolment is confirmed.
                        </p>

                        {(data?.invoicePaymentId || paymentIdsParam) && <ConfirmedPurchase paymentId={data?.invoicePaymentId || paymentIdsParam!.split(",")[0]} />}

                        {(data?.invoicePaymentId || paymentIdsParam) && <Button asChild variant="outline" className="mt-4 w-full"><Link href={`/learner/invoices/${data?.invoicePaymentId || paymentIdsParam?.split(",")[0]}`}>View paid invoice</Link></Button>}
                        <Button
                            onClick={() => router.push("/learner/my-courses")}
                            size="lg"
                            className="mt-4 w-full"
                        >
                            Open My learning
                        </Button>
                    </div>
                ) : null}

                {stillConfirming ? (
                    <div aria-live="polite">
                        <Loader2
                            aria-hidden="true"
                            className="mx-auto mb-4 h-10 w-10 text-[var(--ls-accent)]"
                        />
                        <h1 className="text-xl font-semibold text-[var(--ls-ink)]">
                            Your payment is being confirmed
                        </h1>
                        <p className="mt-2 text-sm text-[var(--ls-ink-quiet)]">
                            Your bank is still processing it. Your module appears in My learning as soon as
                            the payment is confirmed. Your invoice will be available in the app. You do not need to pay again.
                        </p>
                        <Button onClick={() => router.push("/learner/my-courses")} size="lg" className="mt-4 w-full">
                            Open My learning
                        </Button>
                    </div>
                ) : null}

                {isError || verificationRejected ? (
                    <div aria-live="polite">
                        <XCircle
                            aria-hidden="true"
                            className="mx-auto mb-4 h-12 w-12 text-[var(--ls-risk)]"
                        />
                        <h1 className="text-xl font-semibold text-[var(--ls-ink)]">
                            {data?.status === "REFUNDED" ? "Payment refunded" : data?.status === "FAILED" ? "Payment not completed in time" : data?.status === "CANCELLED" ? "Payment replaced by a newer checkout" : "Verification failed"}
                        </h1>
                        <p className="mt-2 text-sm text-[var(--ls-ink-quiet)]">
                            {verificationRejected ? data.message : "We could not verify your payment right now."}
                        </p>
                        {error ? (
                            <div className="mt-4 rounded-md border border-[var(--ls-divider)] bg-[var(--ls-risk-tint)] p-4 text-left text-sm text-[var(--ls-risk)]">
                                <span className="mb-1 block font-semibold">Error details</span>
                                {String((error as any)?.message || "An unknown error occurred")}
                            </div>
                        ) : null}
                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                            <Button
                                onClick={() => verifyInput && verifyPayment(verifyInput)}
                                size="lg"
                                className="w-full"
                            >
                                Retry Verification
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => router.push("/contact")}
                                size="lg"
                                className="w-full"
                            >
                                Contact Support
                            </Button>
                        </div>
                    </div>
                ) : null}
            </Panel>
        </LearningSurface>
    );
}

export default function PaymentSuccessPage() {
    return (
        <Suspense
            fallback={
                <LearningSurface>
                    <Panel className="mx-auto max-w-lg p-4 text-center">
                        <Loader2
                            aria-hidden="true"
                            className="mx-auto h-10 w-10 animate-spin text-[var(--ls-accent)]"
                        />
                    </Panel>
                </LearningSurface>
            }
        >
            <PaymentSuccessContent />
        </Suspense>
    );
}
