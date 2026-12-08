"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { moduleStory } from "@/features/courses/module-story";
import { ModuleArtwork } from "./module-artwork";
import styles from "./module-cover.module.css";

/** A module's picture: its uploaded thumbnail, or the brand's illustrated scene for its topic. */
export function ModuleCover({ title, thumbnail, className, showTitle = true, eager = false, children }: {
    title: string;
    thumbnail?: string | null;
    className?: string;
    /** Print the title on the illustrated scene (an uploaded thumbnail is never written on). */
    showTitle?: boolean;
    eager?: boolean;
    children?: ReactNode;
}) {
    const [failed, setFailed] = useState(false);
    const story = moduleStory(title);
    const picture = thumbnail && !failed;
    return (
        <div className={cn(styles.cover, className)} data-theme={story.theme}>
            {picture ? (
                <Image src={thumbnail} alt="" fill unoptimized sizes="(min-width: 1024px) 60vw, 100vw" loading={eager ? "eager" : "lazy"} className={styles.image} onError={() => setFailed(true)} />
            ) : (
                <>
                    <span className={styles.art} aria-hidden="true"><ModuleArtwork theme={story.theme} /></span>
                    {showTitle ? <span className={styles.text} aria-hidden="true"><small>{story.focus}</small><strong>{title}</strong></span> : null}
                </>
            )}
            {children}
        </div>
    );
}
