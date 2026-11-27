import { Fragment, type ReactNode } from "react";
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Panel } from "./learning-surface";
import { cn } from "@/lib/utils";

export interface OpsColumn<T> {
    /** Stable identity for the column. */
    key: string;
    header: string;
    cell: (row: T) => ReactNode;
    /** Right-align and use tabular figures: dates, money, counts. */
    numeric?: boolean;
    /** The record's title on narrow screens. Exactly one column should set it. */
    primary?: boolean;
    /** Sits under the title on narrow screens rather than in the field list. */
    secondary?: boolean;
    /** Sits beside the title on narrow screens: status pills. */
    badge?: boolean;
    /** Kept in the table but dropped from the narrow-screen field list. */
    hideOnNarrow?: boolean;
    /** Keep the cell on one line (ids, pills, dates) so badges never squash onto two lines. */
    nowrap?: boolean;
    headerClassName?: string;
}

interface OpsListProps<T> {
    /** Screen-reader caption naming the table and its position in the set. */
    caption: string;
    columns: OpsColumn<T>[];
    rows: T[];
    getRowKey: (row: T) => string;
    /** Row actions, repeated in both presentations. */
    renderActions?: (row: T) => ReactNode;
    actionsHeader?: string;
    /** Dim and freeze the list while a background refetch is in flight. */
    isFetching?: boolean;
    /** Width at which the dense table replaces the record list. */
    breakpoint?: "md" | "lg" | "xl";
    /**
     * Fit the table to the page with no sideways scrolling: full width, columns
     * sized to their content, uniform cell padding and middle alignment.
     */
    fit?: boolean;
    footer?: ReactNode;
}

/**
 * One data set, two presentations: a dense semantic table on wide screens and
 * labelled records on narrow ones, where a horizontally scrolling table would
 * push the row actions out of reach. Both are built from the same columns, so
 * neither can silently lose a field.
 */
export function OpsList<T>({
    caption,
    columns,
    rows,
    getRowKey,
    renderActions,
    actionsHeader = "Actions",
    isFetching,
    breakpoint = "md",
    fit = false,
    footer,
}: OpsListProps<T>) {
    /** Shared padding and alignment for header and body cells in fit mode. */
    const fitCell = fit ? "px-4 py-3.5 sm:px-4 sm:py-3.5 align-middle" : undefined;
    // Written out in full so Tailwind generates each class.
    const tableOnly = { md: "hidden md:block", lg: "hidden lg:block", xl: "hidden xl:block" }[breakpoint];
    const recordsOnly = { md: "md:hidden", lg: "lg:hidden", xl: "xl:hidden" }[breakpoint];

    const primary = columns.find((c) => c.primary) ?? columns[0];
    const secondaries = columns.filter((c) => c.secondary);
    const badges = columns.filter((c) => c.badge);
    const fields = columns.filter(
        (c) => !c.primary && !c.secondary && !c.badge && !c.hideOnNarrow && c !== primary,
    );

    return (
        <Panel className="overflow-hidden">
            <div aria-busy={isFetching || undefined} className={cn(isFetching && "pointer-events-none opacity-50")}>
                <div className={tableOnly}>
                    <Table className={cn(fit && "w-full table-auto")}>
                        <TableCaption className="sr-only">{caption}</TableCaption>
                        <TableHeader className="bg-[var(--ls-paper-quiet)]">
                            <TableRow className="border-[var(--ls-divider)]">
                                {columns.map((column) => (
                                    <TableHead
                                        key={column.key}
                                        className={cn(
                                            "text-xs font-semibold tracking-wide text-[var(--ls-ink-quiet)]",
                                            column.numeric && "text-right",
                                            fit && "h-auto whitespace-nowrap",
                                            fitCell,
                                            column.headerClassName,
                                        )}
                                    >
                                        {column.header}
                                    </TableHead>
                                ))}
                                {renderActions ? (
                                    <TableHead className={cn("text-right text-[var(--ls-ink-quiet)]", fit && "h-auto whitespace-nowrap", fitCell)}>
                                        {actionsHeader}
                                    </TableHead>
                                ) : null}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((row) => (
                                <TableRow
                                    key={getRowKey(row)}
                                    className="border-[var(--ls-divider)] hover:bg-[var(--ls-paper-quiet)]"
                                >
                                    {columns.map((column) => (
                                        <TableCell
                                            key={column.key}
                                            className={cn(
                                                column === primary
                                                    ? "font-medium text-[var(--ls-ink)]"
                                                    : "text-[var(--ls-ink-quiet)]",
                                                column.numeric && "ls-nums text-right",
                                                column.nowrap && "whitespace-nowrap",
                                                fit ? fitCell : "align-top leading-relaxed",
                                            )}
                                        >
                                            {column.cell(row)}
                                        </TableCell>
                                    ))}
                                    {renderActions ? (
                                        <TableCell className={cn("text-right", fitCell)}>
                                            <div className={cn("flex justify-end gap-2", fit ? "flex-nowrap" : "flex-wrap")}>
                                                {renderActions(row)}
                                            </div>
                                        </TableCell>
                                    ) : null}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>

                <ul className={cn("divide-y divide-[var(--ls-divider)]", recordsOnly)}>
                    {rows.map((row) => (
                        <li key={getRowKey(row)} className="space-y-3 p-4">
                            <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-3">
                                    {/* A div, not a p: cells may contain block elements (badges, stacked lines). */}
                                    <div className="min-w-0 font-medium text-[var(--ls-ink)]">
                                        {primary.cell(row)}
                                    </div>
                                    {badges.length > 0 ? (
                                        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                                            {badges.map((column) => (
                                                <Fragment key={column.key}>
                                                    {column.cell(row)}
                                                </Fragment>
                                            ))}
                                        </div>
                                    ) : null}
                                </div>
                                {secondaries.map((column) => (
                                    <div
                                        key={column.key}
                                        className="truncate text-sm text-[var(--ls-ink-quiet)]"
                                    >
                                        {column.cell(row)}
                                    </div>
                                ))}
                            </div>

                            {fields.length > 0 ? (
                                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                                    {fields.map((column) => (
                                        <Fragment key={column.key}>
                                            <dt className="text-[var(--ls-ink-quiet)]">
                                                {column.header}
                                            </dt>
                                            <dd
                                                className={cn(
                                                    "truncate text-right text-[var(--ls-ink)]",
                                                    column.numeric && "ls-nums",
                                                )}
                                            >
                                                {column.cell(row)}
                                            </dd>
                                        </Fragment>
                                    ))}
                                </dl>
                            ) : null}

                            {renderActions ? (
                                <div className="flex gap-2">{renderActions(row)}</div>
                            ) : null}
                        </li>
                    ))}
                </ul>
            </div>
            {footer}
        </Panel>
    );
}

interface OpsPagerProps {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    disabled?: boolean;
}

export function OpsPager({ currentPage, totalPages, onPageChange, disabled }: OpsPagerProps) {
    if (totalPages <= 1) return null;
    return (
        <div className="flex items-center justify-between border-t border-[var(--ls-divider)] px-4 py-3">
            <div className="ls-nums text-sm text-[var(--ls-ink-quiet)]">
                Page {currentPage} of {totalPages}
            </div>
            <div className="flex gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1 || disabled}
                >
                    Previous
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages || disabled}
                >
                    Next
                </Button>
            </div>
        </div>
    );
}

interface ResultCountProps {
    isLoading?: boolean;
    isError?: boolean;
    total?: number;
    shown: number;
    /** Singular noun, e.g. "user". Pluralised with a trailing s. */
    noun: string;
    plural?: string;
}

export function ResultCount({
    isLoading,
    isError,
    total,
    shown,
    noun,
    plural,
}: ResultCountProps) {
    const many = plural ?? `${noun}s`;
    const text = isLoading
        ? `Loading ${many}…`
        : isError
          ? `${many.charAt(0).toUpperCase()}${many.slice(1)} could not be loaded`
          : total !== undefined
            ? `${total} ${total === 1 ? noun : many}`
            : `${shown} shown`;
    return (
        <p aria-live="polite" className="ls-nums text-sm text-[var(--ls-ink-quiet)]">
            {text}
        </p>
    );
}
