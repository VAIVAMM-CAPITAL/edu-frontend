"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Compass, Layers3, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { moduleStory } from "@/features/courses/module-story";
import { CoursePrice } from "@/components/commerce/course-price";
import styles from "./FindYourPath.module.css";

const PATHS = [
    { title: "I'm new to the markets", description: "Start with the language, mechanics and risk.", icon: Compass, topics: [/introduction.*forex|forex.*foundation/i, /basic.*risk|risk.*management/i, /support|resistance/i] },
    { title: "I want to read the chart", description: "Connect structure, liquidity and market context.", icon: Layers3, topics: [/support|structure/i, /liquidity/i, /order block|gold/i] },
    { title: "I want a steadier process", description: "Work on risk, psychology and consistent habits.", icon: ShieldCheck, topics: [/basic.*risk|risk.*management/i, /psycholog/i] },
];

export function FindYourPath() {
    const [selected, setSelected] = useState(0);
    const library = useVideoLibrary();
    const reduced = useReducedMotion();
    const modules = library.data?.data ?? [];
    const recommendations = PATHS[selected].topics.flatMap(topic => {
        const match = modules.find(module => topic.test(module.title));
        return match ? [match] : [];
    }).filter((module, index, list) => list.findIndex(item => item.courseId === module.courseId) === index);

    return (
        <section id="find-your-path" className={styles.section} aria-labelledby="path-heading">
            <div className={styles.layout}>
                <div>
                    <p className={styles.eyebrow}>A starting point that fits you</p>
                    <h2 id="path-heading" className="headline">Where are you starting from?</h2>
                    <div role="group" aria-label="Choose your learning focus" className={styles.choices}>
                        {PATHS.map(({ title, description, icon: Icon }, index) => <button key={title} type="button" aria-pressed={selected === index} aria-controls="path-recommendations" onClick={() => setSelected(index)}><Icon size={19} strokeWidth={1.5} aria-hidden="true" /><span><strong>{title}</strong><small>{description}</small></span>{selected === index ? <Check size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}</button>)}
                    </div>
                </div>
                <div id="path-recommendations" className={styles.recommendations}>
                    <div className={styles.listHeading}><span>YOUR SUGGESTED START</span><p aria-live="polite">{PATHS[selected].title}</p></div>
                    {library.isLoading ? <p role="status" className={styles.message}>Finding your starting modules…</p> : library.isError ? <p role="alert" className={styles.message}>We couldn’t load the modules. <button type="button" onClick={() => void library.refetch()}>Try again</button></p> : !recommendations.length ? <p role="status" className={styles.message}>Modules for this focus are coming soon. <Link href="/courses">Explore the catalogue</Link></p> : <ol>
                        {recommendations.map((module, index) => <motion.li key={`${selected}-${module.courseId}`} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .22, delay: index * .05 }}>
                            <span className={styles.number}>0{index + 1}</span>
                            <div className={styles.module}><p className={styles.focus}>{moduleStory(module.title).focus}</p><h3>{module.title}</h3><div className={styles.row}><CoursePrice course={module} priceClassName="text-sm font-semibold text-[var(--text-primary)]" className="text-xs text-[var(--text-secondary)]" /><Link href={`/courses/${encodeURIComponent(module.courseId)}`}>Explore module<ArrowRight size={14} aria-hidden="true" /></Link></div></div>
                        </motion.li>)}
                    </ol>}
                    <p className={styles.note}>A suggested route, not an access requirement. Choose individual modules or compare <Link href="/#chapter-plans">membership plans</Link>.</p>
                </div>
            </div>
        </section>
    );
}
