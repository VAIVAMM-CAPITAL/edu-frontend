"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { ChevronsUpDown, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./dashboard.module.css";

export { styles as dashboardStyles };

/** Tile and meter colours: Phantom King gold, green, amber and charcoal. */
export const TONES = { gold: "#c39a3b", green: "#1f8a57", amber: "#d9822b", ink: "#5b4d36" } as const;

export function StatRow({ label, items, loading = false }: { label: string; items: { label: string; value: string; icon: LucideIcon; tone: string }[]; loading?: boolean }) {
    return (
        <section aria-label={label}>
            <dl className={styles.stats} aria-busy={loading || undefined}>
                {items.map(({ label: name, value, icon: Icon, tone }) => (
                    <div key={name} className={styles.stat}>
                        <i aria-hidden="true" style={{ "--tone": tone } as CSSProperties}><Icon /></i>
                        <div className="min-w-0"><dt>{name}</dt><dd>{loading ? "–" : value}</dd></div>
                    </div>
                ))}
            </dl>
        </section>
    );
}

export function Trend({ change, label }: { change: number | null; label: string }) {
    if (change === null) return <span>{label}</span>;
    const down = change < 0;
    const Icon = down ? TrendingDown : TrendingUp;
    return <span><em className={styles.trend} data-down={down}><Icon aria-hidden="true" />{Math.abs(Math.round(change * 10) / 10)}%<span className="sr-only">{down ? " lower" : " higher"}</span></em>{label}</span>;
}

/** Five columns with one always highlighted: the tallest, or the one being pointed at. */
export function ColumnChart({ data, unit, suffix = "", figure, max: fixedMax }: { data: { key: string; label: string; value: number }[]; unit: string; suffix?: string; figure?: ReactNode; max?: number }) {
    const highest = data.reduce((best, item, index) => (item.value > (data[best]?.value ?? -1) ? index : best), 0);
    const [over, setOver] = useState<number | null>(null);
    const on = over ?? highest;
    const peak = Math.max(1, ...data.map((item) => item.value));
    const step = [1, 2, 3, 5, 10, 15, 20, 25, 50, 75, 100, 150, 250, 500, 1000, 2500, 5000, 10000].find((value) => value * 4 >= peak) ?? Math.ceil(peak / 4);
    const top = fixedMax ?? step * 4;
    return (
        <div className={styles.chart}>
            <div className={styles.figure}>{figure}</div>
            <div data-layout-roomy className={styles.plot} style={{ "--bars": data.length } as CSSProperties} onMouseLeave={() => setOver(null)}>
                <div className={styles.grid} aria-hidden="true">{[4, 3, 2, 1, 0].map((line) => <span key={line}><b>{(top / 4) * line}</b></span>)}</div>
                {data.map((item, index) => (
                    <div key={item.key} role="img" aria-label={`${item.label}: ${item.value}${suffix} ${unit}`} tabIndex={0} className={styles.bar} data-on={index === on} style={{ "--h": `${(item.value / top) * 100}%` } as CSSProperties} onMouseEnter={() => setOver(index)} onFocus={() => setOver(index)} onBlur={() => setOver(null)}>
                        <i />
                        <span title={item.label}>{item.label}</span>
                        {index === on ? <div className={styles.tip}>{item.label}<b>{unit[0].toUpperCase() + unit.slice(1)}: {item.value}{suffix}</b></div> : null}
                    </div>
                ))}
            </div>
        </div>
    );
}

export type Column<Row> = { key: string; label: string; value: (row: Row) => number | string | null; render?: (row: Row) => ReactNode };

/** A small table whose headings sort it. */
export function SortableTable<Row>({ caption, rows, columns, rowKey }: { caption: string; rows: Row[]; columns: Column<Row>[]; rowKey: (row: Row) => string }) {
    const [sort, setSort] = useState<{ key: string; down: boolean } | null>(null);
    const column = columns.find((item) => item.key === sort?.key);
    const sorted = column ? [...rows].sort((a, b) => {
        const [x, y] = [column.value(a), column.value(b)];
        const order = typeof x === "number" || typeof y === "number" ? Number(x ?? -1) - Number(y ?? -1) : String(x ?? "").localeCompare(String(y ?? ""), undefined, { numeric: true });
        return sort!.down ? -order : order;
    }) : rows;
    return (
        <div className={styles.tableWrap}>
            <table className={styles.table}>
                <caption className="sr-only">{caption}</caption>
                <thead><tr>{columns.map((item) => (
                    <th key={item.key} scope="col" aria-sort={sort?.key === item.key ? (sort.down ? "descending" : "ascending") : "none"}>
                        <button type="button" onClick={() => setSort((now) => ({ key: item.key, down: now?.key === item.key ? !now.down : item.key !== columns[0].key }))}>{item.label}<ChevronsUpDown aria-hidden="true" /></button>
                    </th>
                ))}</tr></thead>
                <tbody>{sorted.map((row) => <tr key={rowKey(row)}>{columns.map((item) => <td key={item.key}>{item.render ? item.render(row) : item.value(row) ?? "–"}</td>)}</tr>)}</tbody>
            </table>
        </div>
    );
}

export function Meters({ items }: { items: { key: string; label: string; icon: LucideIcon; value: number; total: number; note?: string; from: string; to: string; text?: string }[] }) {
    return (
        <ul className={styles.meters}>
            {items.map(({ key, label, icon: Icon, value, total, note, from, to, text }) => {
                const share = total > 0 ? Math.min(100, (value / total) * 100) : 0;
                return (
                    <li key={key}>
                        <div className={styles.meterTop}><Icon aria-hidden="true" /><span title={label}>{label}</span><b>{text ?? `${value.toLocaleString()} / ${total.toLocaleString()}`}</b>{note ? <em>{note}</em> : null}</div>
                        <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share)} className={styles.track}><i data-zero={share === 0} style={{ "--w": `${share}%`, "--from": from, "--to": to } as CSSProperties} /></div>
                    </li>
                );
            })}
        </ul>
    );
}

export function DashCard({ id, title, note, action, ruled = false, className, children }: { id: string; title: string; note?: ReactNode; action?: ReactNode; ruled?: boolean; className?: string; children: ReactNode }) {
    return (
        <section aria-labelledby={id} className={cn(styles.card, className)}>
            <div className={cn(styles.cardHead, ruled && styles.ruled)}>
                <div className="min-w-0"><h2 id={id}>{title}</h2>{note ? <p>{note}</p> : null}</div>
                {action}
            </div>
            {children}
        </section>
    );
}
