"use client";

import { useId } from "react";
import Image from "next/image";
import Link from "next/link";
import { Clock3, PlayCircle } from "lucide-react";
import { CoursePrice } from "@/components/commerce/course-price";
import { ModuleCover } from "@/features/courses/components/module-cover";
import { moduleStory } from "@/features/courses/module-story";
import type { LibraryModule } from "@/features/courses/video-library.api";
import { formatDuration } from "@/lib/duration";
import { isPurchasable } from "@/lib/market";
import styles from "../../landing.module.css";

export function LandingModuleCard({ module }: { module: LibraryModule }) {
  const titleId = useId();
  const id = encodeURIComponent(module.courseId);
  const story = moduleStory(module.title);
  const upcoming = module.videoCount === 0 && !module.hasAccess;
  const onSale = !upcoming && !module.hasAccess && !module.isPurchased && isPurchasable(module);
  return (
    <article className={styles.card} aria-labelledby={titleId} data-testid="module-card">
      <ModuleCover title={module.title} thumbnail={module.thumbnail} className={styles.cover}>
        <span className={styles.notch}>{upcoming ? "Coming soon" : module.category?.name ?? "Video module"}</span>
      </ModuleCover>
      <div className={styles.body}>
        <h3 id={titleId}><Link href={module.hasAccess && !upcoming ? `/learner/courses/${id}/watch` : `/courses/${id}`}>{module.title}</Link></h3>
        <p>{story.outcome}</p>
        <div className={styles.chips}><span><PlayCircle aria-hidden="true" />{module.videoCount} videos</span>{module.duration ? <span><Clock3 aria-hidden="true" />{formatDuration(module.duration)}</span> : null}</div>
        <div className={styles.foot}>
          <span className={styles.by}><span aria-hidden="true"><Image src="/brand/phantom-king-crown-2026.png" alt="" width={52} height={42} /></span>{onSale ? "One-time payment" : "Phantom King"}</span>
          {upcoming ? <span className={styles.notice}>Videos coming soon</span> : <CoursePrice course={module} priceClassName={onSale ? styles.amount : undefined} className={onSale ? styles.price : "max-w-28 text-right text-xs"} />}
        </div>
      </div>
    </article>
  );
}
