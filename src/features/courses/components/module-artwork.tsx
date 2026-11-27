import { useId } from "react";

/** Dimensional subject illustrations; SVG keeps the cards light and sharp on every screen. */
export function ModuleArtwork({ theme }: { theme: string }) {
    const id = useId().replace(/:/g, "");
    const face = `url(#${id}-face)`;
    const glow = `url(#${id}-glow)`;
    const edge = "var(--art-light, #d6bb81)";
    const side = "var(--art-deep, #765934)";
    const slab = (x: number, y: number, width: number, height: number, depth = 12) => (
        <g>
            <path d={`M${x} ${y}l${depth} -${depth}h${width}l-${depth} ${depth}Z`} fill={edge} />
            <path d={`M${x + width} ${y}l${depth} -${depth}v${height}l-${depth} ${depth}Z`} fill={side} />
            <rect x={x} y={y} width={width} height={height} rx="3" fill={face} stroke="white" strokeOpacity=".35" />
        </g>
    );
    const shield = "M187 44 247 68V117C247 157 222 185 187 204C152 185 127 157 127 117V68Z";
    const brain = "M139 191V161C114 152 103 129 111 106C118 85 140 74 160 81C170 58 197 55 216 69C240 58 264 71 270 92C294 98 304 122 292 142C296 163 278 180 258 177V191Z";
    const scene = (() => {
        switch (theme) {
            case "forex": return <>
                {slab(83, 96, 77, 91, 17)}{slab(233, 73, 77, 91, 17)}
                <text x="122" y="156" textAnchor="middle" fontSize="45" fontFamily="Georgia, serif" fill="white">$</text>
                <text x="272" y="134" textAnchor="middle" fontSize="45" fontFamily="Georgia, serif" fill="white">€</text>
                <path d="M109 67C152 34 213 34 244 54M232 39 249 55 227 61M290 193C251 224 191 223 160 203M171 218 154 202 176 196" fill="none" stroke={edge} strokeWidth="6" />
            </>;
            case "liquidity": return <>
                {[0, 1, 2, 3].map(i => <g key={i} opacity={1 - i * .08}>
                    {slab(73 + i * 9, 69 + i * 34, 105 - i * 8, 18, 11)}
                    {slab(218, 69 + i * 34, 92 - i * 12, 18, 11)}
                </g>)}
                <path d="M199 51V217" stroke={edge} strokeDasharray="3 7" opacity=".7" />
                <circle cx="199" cy="128" r="9" fill="white" stroke={edge} strokeWidth="5" />
            </>;
            case "risk": return <>
                <path d={shield} transform="translate(19 10)" fill={side} />
                <path d="M187 44 206 54 266 78 247 68Z" fill={edge} />
                <path d={shield} fill={face} stroke={edge} strokeWidth="2" />
                <path d="M187 60 231 78V116C231 146 213 171 187 187C161 171 143 146 143 116V78Z" fill="none" stroke="white" strokeOpacity=".3" />
                <path d="m163 118 17 17 34-38" fill="none" stroke="white" strokeWidth="8" />
                {slab(273, 152, 20, 38, 7)}{slab(306, 126, 20, 64, 7)}
            </>;
            case "structure": return <>
                <path d="m59 199 196 24 93-43-194-23Z" fill={side} opacity=".17" />
                {slab(93, 147, 36, 46, 15)}{slab(166, 108, 36, 85, 15)}{slab(239, 65, 36, 128, 15)}
                <path d="m70 138 70-36 58 5 72-62 48 12" transform="translate(0 7)" fill="none" stroke={side} strokeWidth="7" opacity=".4" />
                <path d="m70 138 70-36 58 5 72-62 48 12" fill="none" stroke={edge} strokeWidth="5" />
                {[[140,102],[198,107],[270,45]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="5" fill="white" />)}
            </>;
            case "gold": return <>
                <path d="m84 181 64-40 155 18-59 45Z" fill={edge} />
                <path d="m84 181 160 23v20L84 201Z" fill={face} />
                <path d="m244 204 59-45v21l-59 44Z" fill={side} />
                <path d="m113 126 58-43 132 20-54 47Z" fill={edge} stroke="white" strokeOpacity=".5" />
                <path d="m113 126 136 24-5 35-143-23Z" fill={face} />
                <path d="m249 150 54-47 12 33-71 49Z" fill={side} />
                <path d="m165 111 77 12M175 102l74 11" stroke="white" strokeWidth="2" opacity=".6" />
                <path d="M317 61v24M305 73h24M91 88v14M84 95h14" stroke={edge} strokeWidth="2" />
            </>;
            case "mindset": return <>
                <path d={brain} transform="translate(16 12)" fill={side} />
                <path d={brain} fill={face} stroke={edge} strokeWidth="2" />
                <path d="M174 89v76M220 86v78M140 111h116M144 146h113M174 111l46 35M220 111l-46 35" fill="none" stroke="white" strokeOpacity=".65" strokeWidth="2" />
                {[[174,111],[220,111],[174,146],[220,146]].map(([x,y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill="white" />)}
                {slab(151, 202, 101, 9, 10)}
                <circle cx="93" cy="75" r="6" fill={edge} /><circle cx="315" cy="170" r="7" fill={edge} />
            </>;
            case "crypto": return <>
                <path d="m108 88 94-29 90 47-41 80-99-18Z M202 59l49 127M108 88l44 80" stroke={edge} strokeWidth="3" opacity=".65" />
                {[[108,88],[202,59],[292,106],[152,168],[251,186]].map(([x,y], i) => <g key={x}>
                    <path d={`M${x} ${y-23}l23 13v26l-23 13-23-13V${y-10}Z`} transform="translate(8 8)" fill={side} />
                    <path d={`M${x} ${y-23}l23 13v26l-23 13-23-13V${y-10}Z`} fill={face} stroke={edge} strokeWidth="1.5" />
                    <path d={`m${x-12} ${y-6} 12-7 12 7v14l-12 7-12-7Z`} fill={i===1 ? "white" : edge} fillOpacity={i===1 ? .9 : .3} />
                </g>)}
            </>;
            default: return <>
                {slab(112, 115, 81, 83, 17)}{slab(211, 68, 81, 130, 17)}
                <path d="M128 142h44M128 158h32M228 99h44M228 116h44M228 133h31" stroke="white" strokeWidth="3" opacity=".7" />
                <path d="M228 157h44M228 174h31" stroke={edge} strokeWidth="3" />
            </>;
        }
    })();
    return <svg viewBox="0 0 400 250" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="module-editorial-artwork">
        <defs>
            <linearGradient id={`${id}-face`} x1="0" y1="0" x2=".85" y2="1"><stop stopColor="var(--art-light, #d6bb81)" /><stop offset=".45" stopColor="var(--art-tone, #b98b42)" /><stop offset="1" stopColor="var(--art-deep, #765934)" /></linearGradient>
            <radialGradient id={`${id}-glow`}><stop stopColor="var(--art-light, #d6bb81)" stopOpacity=".3" /><stop offset="1" stopColor="var(--art-tone, #b98b42)" stopOpacity="0" /></radialGradient>
        </defs>
        <ellipse cx="204" cy="139" rx="163" ry="103" fill={glow} />
        <ellipse cx="205" cy="222" rx="109" ry="12" fill="var(--art-deep, #765934)" opacity=".13" />
        <g className="module-art-object">{scene}</g>
    </svg>;
}
