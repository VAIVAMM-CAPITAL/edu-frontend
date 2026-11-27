"use client";
import { isVisibleLearningCourse } from "@/features/courses/catalogue-visibility";
import { moduleStory } from "@/features/courses/module-story";
import { ModuleArtwork } from "@/features/courses/components/module-artwork";
import cardStyles from "@/features/courses/components/library-module-card.module.css";
import styles from "./module-suggestions.module.css";
import Link from "next/link";
import { ArrowRight, Crown, Layers3, PlayCircle, Sparkles } from "lucide-react";
import { formatMoney } from "@/lib/market";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/lib/store/auth-store";
import { planPaymentHref, useModuleSuggestions } from "@/features/plans/plans.api";

const clock = (seconds: number | null) => (seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "");

/** Suggestions are discovery, independent of whether the current module is complete. */
export function ModuleSuggestions({ afterCourseId, limit = 3, className }: { afterCourseId?: string; limit?: number; className?: string }) {
    // Suggestions are for users only, never admins; Elite members get none (the API reports all access).
    const isAdmin = useAuthStore((state) => state.user?.role === "PLATFORM_ADMIN");
    const { data, isLoading, isError, refetch } = useModuleSuggestions(afterCourseId, !isAdmin);
    const upgrade = data?.suggestedUpgrade;
    const items = (data?.data ?? []).filter(module => module.courseId !== afterCourseId && isVisibleLearningCourse(module)).slice(0, limit);
    if (isAdmin) return null;
    if (isLoading) return <p role="status" className={cn(styles.loading, className)}><Sparkles size={16} aria-hidden="true" />Finding your next module…</p>;
    if (isError) return <p role="alert" className={cn(styles.loading, className)}>Suggestions could not be loaded. <button type="button" className="underline" onClick={() => void refetch()}>Try again</button></p>;
    if (!data || data.allAccess || (items.length === 0 && !upgrade)) return null;
    return (
        <section aria-label="Suggested modules and upgrades" className={cn(styles.section, className)} data-testid="module-suggestions">
            <div className={styles.heading}>
                <span className={styles.headingIcon}><Sparkles size={20} aria-hidden="true" /></span>
                <div><p className={styles.eyebrow}>Continue your journey</p><h3>{items.length ? "Explore your next module" : "Your next step"}</h3></div>
            </div>
            {upgrade && <div className={styles.upgrade}>
                <div>
                    <p className={styles.upgradeTitle}><Crown size={23} aria-hidden="true" />Upgrade to {upgrade.name}</p>
                    <p className={styles.upgradeCopy}>Lifetime access · one-time payment</p>
                    <Link href={planPaymentHref(upgrade.planId)} className={styles.upgradeButton}>{Number(upgrade.amountDue) === 0 ? "Activate upgrade" : `Upgrade to ${upgrade.name}`}<ArrowRight size={15} aria-hidden="true" /></Link>
                </div>
                <dl className={styles.prices}>
                    <div><dt>Plan price</dt><dd>{formatMoney(upgrade.price || 0, upgrade.currency)}</dd></div>
                    <div className={styles.credit}><dt>Already paid · credit</dt><dd>−{formatMoney(upgrade.upgradeCredit || 0, upgrade.currency)}</dd></div>
                    <div className={styles.due}><dt>Remaining to pay</dt><dd>{formatMoney(upgrade.amountDue ?? upgrade.price ?? 0, upgrade.currency)}</dd></div>
                </dl>
            </div>}
            {items.length > 0 && <ul className={styles.grid}>
                {items.map((module, index) => {
                    const story = moduleStory(module.title);
                    const href = `/learner/courses/${encodeURIComponent(module.courseId)}`;
                    return <li key={module.courseId} className={cn(cardStyles.card, styles.suggestion)} data-theme={story.theme} style={{ animationDelay: `${index * 70}ms` }}>
                        <div className={cardStyles.artwork}>
                            <div className={cardStyles.editorial} aria-hidden="true"><ModuleArtwork theme={story.theme} /></div>
                            <span className={cardStyles.mediaLabel}><Sparkles size={13} aria-hidden="true" />{index === 0 ? "Up next" : "Explore next"}</span>
                        </div>
                        <div className={cardStyles.body}>
                            <h4><Link href={href} className={styles.titleLink}>{module.title}</Link></h4>
                            <p className={styles.count}><Layers3 size={14} aria-hidden="true" />{module.videoCount} videos</p>
                            <ol className={styles.videos}>
                                {module.videos.map((video, videoIndex) => <li key={`${videoIndex}-${video.title}`} className={styles.video}>
                                    <PlayCircle size={14} aria-hidden="true" /><span title={video.title}>{video.title}</span><span className={styles.duration}>{clock(video.duration)}</span>
                                </li>)}
                                {module.videoCount > module.videos.length && <li className={styles.more}>+ {module.videoCount - module.videos.length} more videos</li>}
                            </ol>
                        </div>
                        <div className={styles.footer}>
                            {module.purchasable && module.price ? <span className={styles.price}>{formatMoney(module.price, module.currency)}</span> : <span className={styles.notAvailable}>Not available in your country</span>}
                            <Link href={href} className={styles.action} aria-label={`View module: ${module.title}`}>View module<ArrowRight size={14} aria-hidden="true" /></Link>
                        </div>
                        {module.includedIn && <Link href="/#chapter-plans" className={styles.planLink}>Also in {module.includedIn.name}</Link>}
                    </li>;
                })}
            </ul>}
        </section>
    );
}
