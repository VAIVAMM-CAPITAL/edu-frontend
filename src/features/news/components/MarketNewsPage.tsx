"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { MarketingPageShell } from "@/components/marketing/MarketingPageShell";
import { PageHeader } from "@/components/marketing/motion/PageHeader";
import { useTopNews, type NewsStory } from "@/features/news/news.api";

const cardBase = "rounded-3xl border border-[var(--fog)] bg-[var(--paper-card)] p-6 shadow-[0_18px_40px_-34px_rgba(23,19,14,0.45)]";

/** "Just now", "12 min ago", "3 h ago", "2 days ago". */
export function timeAgo(iso: string, now: number) {
    const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} h ago`;
    const days = Math.round(hours / 24);
    return `${days} day${days === 1 ? "" : "s"} ago`;
}

const fullDate = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const clockTime = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Re-renders every minute so "12 min ago" stays true while the page is open. */
function useMinuteClock() {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = window.setInterval(() => setNow(Date.now()), 60_000);
        return () => window.clearInterval(timer);
    }, []);
    return now;
}

function StoryCard({ story, rank, now }: { story: NewsStory; rank: number; now: number }) {
    return (
        <li>
            <a
                href={story.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className={`${cardBase} group flex h-full flex-col transition-colors duration-300 hover:border-[var(--gold)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold)]`}
                data-testid="news-story"
            >
                <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold uppercase tracking-[0.16em] text-[var(--gold-dark)]">{story.source}</span>
                    <time dateTime={story.publishedAt} title={fullDate(story.publishedAt)} className="tabular-nums text-[var(--text-secondary)]">
                        {timeAgo(story.publishedAt, now)}
                    </time>
                </div>
                <span aria-hidden="true" className="display mt-5 text-sm text-[var(--gold-dark)]">{String(rank).padStart(2, "0")}</span>
                <h2 className="display mt-1 text-xl text-[var(--text-primary)] sm:text-[1.35rem]" style={{ lineHeight: 1.28 }}>{story.title}</h2>
                {story.summary ? <p className="mb-6 mt-3 line-clamp-4 text-sm leading-relaxed text-[var(--text-secondary)]">{story.summary}</p> : <span className="mb-6" />}
                <span className="mt-auto flex items-center gap-1.5 border-t border-[var(--fog)] pt-4 text-sm font-medium text-[var(--text-primary)]">
                    <span className="group-hover:underline group-hover:underline-offset-4">Read on {story.source}</span>
                    <ArrowUpRight className="h-4 w-4 text-[var(--gold-dark)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                </span>
            </a>
        </li>
    );
}

function StorySkeleton() {
    const bar = "rounded-full bg-[var(--fog)] animate-pulse motion-reduce:animate-none";
    return (
        <li aria-hidden="true" className={`${cardBase} flex h-full min-h-[18rem] flex-col`} data-testid="news-skeleton">
            <div className="flex justify-between"><span className={`${bar} h-3 w-20`} /><span className={`${bar} h-3 w-14`} /></div>
            <span className={`${bar} mt-6 h-3 w-6`} />
            <span className={`${bar} mt-3 h-5 w-11/12`} />
            <span className={`${bar} mt-2 h-5 w-3/4`} />
            <span className={`${bar} mt-5 h-3 w-full`} />
            <span className={`${bar} mt-2 h-3 w-5/6`} />
            <span className={`${bar} mt-2 h-3 w-2/3`} />
            <span className={`${bar} mt-auto h-3 w-28`} />
        </li>
    );
}

function Unavailable({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
    return (
        <div role="status" className={`${cardBase} mx-auto max-w-xl text-center`} data-testid="news-unavailable">
            <p className="display text-xl text-[var(--text-primary)]">Market news is taking a short break</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">We couldn&apos;t reach our news sources just now. Stories usually return within a few minutes.</p>
            <button
                type="button"
                onClick={onRetry}
                disabled={retrying}
                className="mt-5 inline-flex items-center gap-2 rounded-full border border-[var(--fog)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--gold)] disabled:opacity-60"
            >
                <RefreshCw className={`h-4 w-4 ${retrying ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
                {retrying ? "Checking…" : "Try again"}
            </button>
        </div>
    );
}

/** The three latest market stories from public publisher feeds, as editorial cards. */
export function MarketNewsPage() {
    const news = useTopNews();
    const now = useMinuteClock();
    const stories = news.data?.stories ?? [];

    return (
        <MarketingPageShell>
            <main id="main" tabIndex={-1} className="relative pb-20 pt-28 md:pt-36 lg:pt-44">
                <div className="mx-auto max-w-7xl px-6 lg:px-8">
                    <PageHeader
                        eyebrow="Market news"
                        title={<>The three stories <em className="italic text-[var(--gold-dark)]">moving markets now.</em></>}
                        description="A short, curated read from leading forex and macro publishers, refreshed through the day. Each story opens on the publisher's site."
                    />

                    <section aria-labelledby="top-stories" className="mt-14" aria-busy={news.isLoading}>
                        <h2 id="top-stories" className="sr-only">Top stories</h2>
                        {news.isLoading ? (
                            <>
                                <p className="sr-only" role="status">Loading market news…</p>
                                <ul className="grid gap-5 md:grid-cols-3">{[0, 1, 2].map((key) => <StorySkeleton key={key} />)}</ul>
                            </>
                        ) : stories.length ? (
                            <>
                                <ol className="grid gap-5 md:grid-cols-3">
                                    {stories.map((story, index) => <StoryCard key={story.url} story={story} rank={index + 1} now={now} />)}
                                </ol>
                                <p className="mt-5 text-xs text-[var(--text-secondary)]" data-testid="news-updated">
                                    {news.data?.stale
                                        ? `Showing the latest stories we have, from ${clockTime(news.data.fetchedAt)}. Our sources are briefly unreachable.`
                                        : `Updated ${clockTime(news.data!.fetchedAt)} · refreshes every 20 minutes.`}
                                </p>
                            </>
                        ) : (
                            <Unavailable onRetry={() => void news.refetch()} retrying={news.isFetching} />
                        )}
                    </section>

                    <p className="mt-12 max-w-3xl border-t border-[var(--fog)] pt-6 text-xs leading-relaxed text-[var(--text-secondary)]">
                        Headlines and excerpts belong to their publishers and are shown with a link to the full article. Phantom King does not write or endorse these stories. News is for information only and is not investment advice.
                    </p>
                </div>
            </main>
        </MarketingPageShell>
    );
}
