"use client";

import type React from "react";

interface CardTitleProps {
    title: string;
    description?: string;
    action?: React.ReactNode;
}

export function CardTitle({ title, description, action }: CardTitleProps) {
    return (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ls-divider)] px-5 py-4">
            <div className="min-w-0">
                <h2 className="text-base font-semibold text-[var(--ls-ink)]">{title}</h2>
                {description ? <p className="mt-0.5 text-sm text-[var(--ls-ink-quiet)]">{description}</p> : null}
            </div>
            {action}
        </div>
    );
}
