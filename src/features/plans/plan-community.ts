/** Read the configured benefit, including combined labels such as strategy discussions + Telegram. */
export function planCommunityBenefit(features: readonly string[] = [], tier?: number): string | null {
    if (tier === 1) return null; // Phantom Trader never includes community access.
    const telegram = features.filter(feature => /telegram/i.test(feature));
    if (telegram.some(feature => /\bVIP\b/i.test(feature))) return "VIP Telegram Community Access";
    return telegram.length ? "Telegram Community Access" : null;
}
