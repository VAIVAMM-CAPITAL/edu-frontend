/** Editorial summaries of existing curriculum topics; these never change access or grading. */
export function moduleStory(title: string): { outcome: string; theme: string; focus: string } {
    if (/psycholog/i.test(title)) return { outcome: "Recognise emotional decisions and build a repeatable trading routine.", theme: "mindset", focus: "Build consistency" };
    if (/risk/i.test(title)) return { outcome: "Understand position sizing, drawdowns and the role of a risk plan.", theme: "risk", focus: "Protect your process" };
    if (/forex/i.test(title)) return { outcome: "Understand currency pairs, market mechanics and how Forex works.", theme: "forex", focus: "Start with the foundations" };
    if (/liquidity/i.test(title)) return { outcome: "Read liquidity pools and study the context behind market sweeps.", theme: "liquidity", focus: "Look beneath the price" };
    if (/structure|resistance/i.test(title)) return { outcome: "Identify market structure and practise mapping support and resistance.", theme: "structure", focus: "Give the chart context" };
    if (/gold|order block/i.test(title)) return { outcome: "Study order blocks and connect gold price action with its wider context.", theme: "gold", focus: "Connect context and price" };
    if (/bitcoin|crypto|blockchain/i.test(title)) return { outcome: "Explore digital-asset fundamentals, market behaviour and risk.", theme: "crypto", focus: "Understand digital markets" };
    return { outcome: "Build understanding one topic at a time, then check what you have learned.", theme: "general", focus: "Learn with purpose" };
}
