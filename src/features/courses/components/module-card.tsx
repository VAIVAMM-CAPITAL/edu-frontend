"use client";

import { useId, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Clock3, Layers3, PlayCircle } from "lucide-react";
import { PurchasedModuleBadge, PURCHASED_MODULE_MESSAGE } from "@/components/commerce/purchased-module-badge";
import { CoursePrice } from "@/components/commerce/course-price";
import { formatDuration } from "@/lib/duration";
import { cn } from "@/lib/utils";
import type { MarketPrice } from "@/lib/market";
import { moduleStory } from "@/features/courses/module-story";
import { ModuleArtwork } from "./module-artwork";
import styles from "./library-module-card.module.css";

interface ModuleCardData extends MarketPrice {
    courseId: string;
    title: string;
    thumbnail?: string | null;
    description?: string | null;
    hasAccess?: boolean;
    hasSectionAccess?: boolean;
    videoCount?: number;
    duration?: number | null;
    sectionCount?: number;
}

/** One presentation for catalogue and learner cards; access is still checked by the player. */
export function ModuleCard({ module, place = "public", featured = false, intent = "browse", mediaLabel = "Video module", playable = true, planName }: {
    module: ModuleCardData;
    place?: "public" | "learner";
    featured?: boolean;
    intent?: "browse" | "continue";
    mediaLabel?: string;
    playable?: boolean;
    /** Curriculum context, never a claim of ownership. */
    planName?: string;
}) {
    const [imageFailed, setImageFailed] = useState(false);
    const story = moduleStory(module.title);
    const id = encodeURIComponent(module.courseId);
    const continuing = playable && (intent === "continue" || module.hasAccess);
    const actionLabel = continuing ? (intent === "continue" ? "Continue learning" : "Open module") : module.hasSectionAccess ? "View your submodules" : module.hasAccess && !playable ? "View curriculum" : "View module";
    const href = continuing ? `/learner/courses/${id}/watch` : `${place === "learner" ? "/learner" : ""}/courses/${id}`;
    const titleId = useId();
    const upcoming = module.videoCount === 0 && !module.hasAccess;

    return (
        <article className={cn(styles.card, featured && styles.featured)} aria-labelledby={titleId} title={module.hasAccess || module.isPurchased ? PURCHASED_MODULE_MESSAGE : undefined} data-testid="module-card" data-theme={story.theme}>
            <div className={styles.artwork}>
                {module.thumbnail && !imageFailed ? (
                    <Image src={module.thumbnail} alt="" width={720} height={300} unoptimized loading={featured ? "eager" : "lazy"} className={styles.thumbnail} onError={() => setImageFailed(true)} />
                ) : (
                    <div className={styles.editorial} aria-hidden="true">
                        <span className={styles.artworkLabel}>{story.focus}</span>
                        <ModuleArtwork theme={story.theme} />
                    </div>
                )}
                <span className={styles.mediaLabel}><PlayCircle size={14} aria-hidden="true" />{upcoming ? "Coming soon" : featured ? "Featured module" : mediaLabel}</span>
                {module.hasSectionAccess && !module.hasAccess && <PurchasedModuleBadge partial className={styles.purchased} />}
            </div>
            <div className={styles.body}>
                {(module.videoCount !== undefined || module.duration !== undefined) && <div className={styles.metadata}>
                    {module.videoCount !== undefined && <span><PlayCircle size={14} aria-hidden="true" />{module.videoCount} videos</span>}
                    {module.duration !== undefined && <span><Clock3 size={14} aria-hidden="true" />{formatDuration(module.duration || null)}</span>}
                </div>}
                <h3 id={titleId} className={styles.title}><Link href={href}>{module.title}</Link></h3>
                <p className={styles.description}>{module.description || story.outcome}</p>
                <p className={styles.structure}><Layers3 size={14} aria-hidden="true" />{module.sectionCount !== undefined ? `${module.sectionCount} submodules · ` : ""}Self-paced learning</p>
                {module.sectionCount !== undefined && module.sectionCount > 0 && <Link href={`${place === "learner" ? "/learner" : ""}/courses/${id}#module-curriculum`} className="mt-2 flex w-fit min-h-8 items-center gap-1 text-xs font-semibold text-[var(--text-secondary,var(--ls-ink-quiet))] underline underline-offset-4">Explore submodules<ArrowRight size={12} aria-hidden="true" /></Link>}
            </div>
            <div className={styles.footer}>
                <div className={styles.price}>
                    {upcoming ? <span className={styles.priceLabel}>Videos coming soon</span> : planName ? <span className={styles.priceLabel}>Included with {planName}</span> : (module.hasAccess || intent === "continue") && !module.isPurchased ? <PurchasedModuleBadge /> : <CoursePrice course={module} priceClassName={styles.priceAmount} className={styles.priceLabel} />}
                    {!upcoming && !planName && !module.hasAccess && intent !== "continue" && module.purchasable !== false && module.price !== null && <span className={styles.paymentNote}>One-time payment</span>}
                </div>
                <Link href={href} className={styles.action} aria-label={`${actionLabel}: ${module.title}`}>
                    {actionLabel}<ArrowRight size={15} aria-hidden="true" />
                </Link>
            </div>
        </article>
    );
}
