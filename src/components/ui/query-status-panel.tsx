"use client";
import { AlertCircle, WifiOff } from "lucide-react";
import type { FetchStatus, QueryStatus } from "@tanstack/react-query";
import { Panel } from "@/components/learning/learning-surface";
import { Button } from "@/components/ui/button";

export type QueryGate = "ready" | "offline" | "error" | "loading";

interface QueryGateInput {
    status: QueryStatus;
    fetchStatus: FetchStatus;
    hasData: boolean;
}

/**
 * Decides what a query-backed view should render. Cached data always wins,
 * so a failed background refetch or a dropped connection never hides it.
 */
export function getQueryGate({ status, fetchStatus, hasData }: QueryGateInput): QueryGate {
    if (hasData) return "ready";
    if (fetchStatus === "paused") return "offline";
    if (status === "error") return "error";
    if (status === "loading") return "loading";
    return "ready";
}

interface QueryStatusPanelProps {
    gate: "offline" | "error";
    /** What failed to load, e.g. "your courses". */
    noun: string;
    onRetry: () => void;
}

export function QueryStatusPanel({ gate, noun, onRetry }: QueryStatusPanelProps) {
    const offline = gate === "offline";
    const Icon = offline ? WifiOff : AlertCircle;
    return (
        <Panel className="p-4">
            <div role="alert" className="flex flex-col items-center gap-3 text-center">
                <Icon className="h-8 w-8 text-[var(--ls-ink-quiet)]" aria-hidden="true" />
                <p className="text-sm font-medium text-[var(--ls-ink)]">
                    {offline ? `You're offline. Reconnect to load ${noun}.` : `Could not load ${noun}`}
                </p>
                {offline ? null : (
                    <p className="text-sm text-[var(--ls-ink-quiet)]">
                        Check your connection and try again.
                    </p>
                )}
                <Button variant="outline" size="sm" onClick={onRetry}>
                    Retry
                </Button>
            </div>
        </Panel>
    );
}
