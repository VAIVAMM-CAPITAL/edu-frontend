"use client";

import { useId, type ReactNode } from "react";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { cn } from "@/lib/utils";

/**
 * Small, dependency-free SVG charts for the admin KPIs. The drawing scales with
 * its card (fixed aspect ratio), hovering or focusing a point or bar opens the
 * site's white speech-bubble tooltip, and every chart carries a screen-reader table.
 */

export interface ChartDatum {
    key: string;
    /** Axis label, e.g. "17" or "Nov". */
    label: string;
    value: number;
    /** What the tooltip says about this point. */
    detail: ReactNode;
    /** Drawn faintly and not focusable (e.g. days still to come). */
    muted?: boolean;
}

const W = 640;
const H = 240;
const PAD = { left: 52, right: 14, top: 14, bottom: 30 };
const plotW = W - PAD.left - PAD.right;
const plotH = H - PAD.top - PAD.bottom;

/** A round axis top and 4 even steps; whole numbers for counts. */
function scale(values: number[], integer: boolean) {
    const max = Math.max(0, ...values);
    if (max === 0) return { top: integer ? 4 : 1, ticks: integer ? [0, 1, 2, 3, 4] : [0, 0.25, 0.5, 0.75, 1] };
    const rough = max / 4;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough && (!integer || Number.isInteger(candidate))) ?? Math.ceil(rough);
    const stepValue = integer ? Math.max(1, Math.ceil(step)) : step;
    return { top: stepValue * 4, ticks: [0, 1, 2, 3, 4].map((index) => index * stepValue) };
}

function Frame({ ticks, top, formatTick, labels, labelEvery }: { ticks: number[]; top: number; formatTick: (value: number) => string; labels: { x: number; text: string }[]; labelEvery: number }) {
    return (
        <>
            {ticks.map((tick) => {
                const y = PAD.top + plotH - (tick / top) * plotH;
                return (
                    <g key={tick}>
                        <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke="currentColor" strokeOpacity={tick === 0 ? 0.35 : 0.12} />
                        <text x={PAD.left - 8} y={y} textAnchor="end" dominantBaseline="middle" fontSize="11" fill="currentColor" fillOpacity={0.6}>{formatTick(tick)}</text>
                    </g>
                );
            })}
            {labels.map((label, index) => (index % labelEvery === 0 || index === labels.length - 1 ? (
                <text key={`${label.text}-${index}`} x={label.x} y={H - 10} textAnchor="middle" fontSize="11" fill="currentColor" fillOpacity={0.6}>{label.text}</text>
            ) : null))}
        </>
    );
}

/** A hover/focus target placed over a point of the drawing (positions in % of the frame). */
function Hotspot({ left, top, width, height, detail, label }: { left: number; top: number; width?: number; height?: number; detail: ReactNode; label: string }) {
    const box = width !== undefined && height !== undefined;
    return (
        <div
            className="absolute"
            style={box
                ? { left: `${(left / W) * 100}%`, top: `${(top / H) * 100}%`, width: `${(width! / W) * 100}%`, height: `${(height! / H) * 100}%` }
                : { left: `${(left / W) * 100}%`, top: `${(top / H) * 100}%`, transform: "translate(-50%, -50%)" }}
        >
            <InfoTooltip content={<div className="space-y-0.5 text-sm">{detail}</div>} side="top" anchorClassName={box ? "h-full w-full" : undefined}>
                <button type="button" aria-label={label} className={cn("block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--ls-accent)]", box ? "h-full w-full rounded-md hover:bg-black/[0.04] dark:hover:bg-white/[0.06]" : "h-5 w-5")} />
            </InfoTooltip>
        </div>
    );
}

function DataTable({ caption, data, valueHeading, formatValue }: { caption: string; data: ChartDatum[]; valueHeading: string; formatValue: (value: number) => string }) {
    return (
        <table className="sr-only">
            <caption>{caption}</caption>
            <thead><tr><th scope="col">Period</th><th scope="col">{valueHeading}</th></tr></thead>
            <tbody>{data.filter((datum) => !datum.muted).map((datum) => <tr key={datum.key}><th scope="row">{datum.key}</th><td>{formatValue(datum.value)}</td></tr>)}</tbody>
        </table>
    );
}

/** Points joined by a light line: one point per day. */
export function PointChart({ data, caption, valueHeading, integer = true, formatValue = (value) => value.toLocaleString(), labelEvery = 5 }: { data: ChartDatum[]; caption: string; valueHeading: string; integer?: boolean; formatValue?: (value: number) => string; labelEvery?: number }) {
    const { top, ticks } = scale(data.filter((datum) => !datum.muted).map((datum) => datum.value), integer);
    const x = (index: number) => PAD.left + (data.length <= 1 ? plotW / 2 : (index / (data.length - 1)) * plotW);
    const y = (value: number) => PAD.top + plotH - (value / top) * plotH;
    const shown = data.map((datum, index) => ({ ...datum, cx: x(index), cy: y(datum.value) }));
    const line = shown.filter((point) => !point.muted).map((point) => `${point.cx},${point.cy}`).join(" ");
    return (
        <div className="relative w-full text-[var(--ls-ink)]" style={{ aspectRatio: `${W} / ${H}` }} data-testid="point-chart">
            <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
                <Frame ticks={ticks} top={top} formatTick={formatValue} labels={shown.map((point) => ({ x: point.cx, text: point.label }))} labelEvery={labelEvery} />
                <polyline points={line} fill="none" stroke="var(--ls-accent, #b8923a)" strokeOpacity={0.45} strokeWidth={1.5} />
                {shown.map((point) => (
                    <circle key={point.key} cx={point.cx} cy={point.cy} r={point.value > 0 ? 4.5 : 3}
                        fill={point.muted ? "none" : point.value > 0 ? "var(--ls-accent, #b8923a)" : "var(--ls-paper, #fff)"}
                        stroke={point.muted ? "currentColor" : "var(--ls-accent, #b8923a)"} strokeOpacity={point.muted ? 0.2 : 1} strokeWidth={1.5} />
                ))}
            </svg>
            {shown.filter((point) => !point.muted).map((point) => <Hotspot key={point.key} left={point.cx} top={point.cy} detail={point.detail} label={`${point.key}: ${formatValue(point.value)} ${valueHeading.toLowerCase()}`} />)}
            <DataTable caption={caption} data={data} valueHeading={valueHeading} formatValue={formatValue} />
        </div>
    );
}

/** Vertical bars: one per month. */
export function BarChart({ data, caption, valueHeading, integer = true, formatValue = (value) => value.toLocaleString() }: { data: ChartDatum[]; caption: string; valueHeading: string; integer?: boolean; formatValue?: (value: number) => string }) {
    const { top, ticks } = scale(data.map((datum) => datum.value), integer);
    const slot = plotW / Math.max(1, data.length);
    const barW = Math.min(36, slot * 0.6);
    const bars = data.map((datum, index) => {
        const height = (datum.value / top) * plotH;
        const cx = PAD.left + slot * index + slot / 2;
        return { ...datum, cx, x: cx - barW / 2, y: PAD.top + plotH - height, height };
    });
    return (
        <div className="relative w-full text-[var(--ls-ink)]" style={{ aspectRatio: `${W} / ${H}` }} data-testid="bar-chart">
            <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
                <Frame ticks={ticks} top={top} formatTick={formatValue} labels={bars.map((bar) => ({ x: bar.cx, text: bar.label }))} labelEvery={1} />
                {bars.map((bar) => (
                    <rect key={bar.key} x={bar.x} y={bar.height > 0 ? bar.y : PAD.top + plotH - 1.5} width={barW} height={Math.max(bar.height, 1.5)} rx={4}
                        fill="var(--ls-accent, #b8923a)" fillOpacity={bar.value > 0 ? (bar.muted ? 0.35 : 0.9) : 0.2} />
                ))}
                {bars.filter((bar) => bar.value > 0).map((bar) => (
                    <text key={`${bar.key}-value`} x={bar.cx} y={Math.max(PAD.top + 10, bar.y - 6)} textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor" fillOpacity={0.85} data-testid="bar-value">{formatValue(bar.value)}</text>
                ))}
            </svg>
            {bars.map((bar) => <Hotspot key={bar.key} left={bar.cx - slot / 2} top={PAD.top} width={slot} height={plotH} detail={bar.detail} label={`${bar.key}: ${formatValue(bar.value)} ${valueHeading.toLowerCase()}`} />)}
            <DataTable caption={caption} data={data} valueHeading={valueHeading} formatValue={formatValue} />
        </div>
    );
}

/** Brand-friendly slice colours that read on light and dark cards. */
export const SLICE_COLOURS = ["#cda851", "#7a5c1e", "#5b7c99", "#8f514b", "#4f7a5a", "#a77bb0"];

/** A donut with a legend: share of a whole, e.g. members per plan. */
export function DonutChart({ slices, caption, centreLabel, unit }: { slices: { key: string; label: string; value: number; colour: string }[]; caption: string; centreLabel: string; unit: [string, string] }) {
    const id = useId();
    const total = slices.reduce((sum, slice) => sum + slice.value, 0);
    const radius = 70;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    const word = (count: number) => (count === 1 ? unit[0] : unit[1]);
    return (
        <div className="flex flex-col items-center gap-5" data-testid="donut-chart">
            <div className="relative h-44 w-44 shrink-0">
                <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle cx="90" cy="90" r={radius} fill="none" stroke="currentColor" strokeOpacity={0.1} strokeWidth="26" />
                    {total > 0 && slices.map((slice) => {
                        const length = (slice.value / total) * circumference;
                        const element = slice.value > 0 ? <circle key={slice.key} cx="90" cy="90" r={radius} fill="none" stroke={slice.colour} strokeWidth="26" strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset} /> : null;
                        offset += length;
                        return element;
                    })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-2xl font-semibold tabular-nums text-[var(--ls-ink)]">{total.toLocaleString()}</span>
                    <span className="text-xs text-[var(--ls-ink-quiet)]">{centreLabel}</span>
                </div>
            </div>
            <span id={id} className="sr-only">{caption}</span>
            <ul className="w-full min-w-0 space-y-2" aria-labelledby={id}>
                {slices.map((slice) => (
                    <li key={slice.key} className="flex items-center gap-3 rounded-lg border border-[var(--ls-divider)] px-3 py-2 text-sm" data-testid="donut-legend-item">
                        <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ background: slice.colour }} />
                        <span className="min-w-0 flex-1 truncate font-medium text-[var(--ls-ink)]">{slice.label}</span>
                        <span className="shrink-0 tabular-nums text-[var(--ls-ink)]">{slice.value.toLocaleString()} {word(slice.value)}</span>
                        <span className="w-11 shrink-0 text-right text-xs tabular-nums text-[var(--ls-ink-quiet)]">{total ? Math.round((slice.value / total) * 100) : 0}%</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
