"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { moduleStory } from "@/features/courses/module-story";
import { CoursePrice } from "@/components/commerce/course-price";
import styles from "../../landing.module.css";

const PATHS = [
    { title: "I'm new to the markets", description: "Start with the language, mechanics and risk.", topics: [/introduction.*forex|forex.*foundation/i, /basic.*risk|risk.*management/i, /support|resistance/i] },
    { title: "I want to read the chart", description: "Connect structure, liquidity and market context.", topics: [/support|structure/i, /liquidity/i, /order block|gold/i] },
    { title: "I want a steadier process", description: "Work on risk, psychology and consistent habits.", topics: [/basic.*risk|risk.*management/i, /psycholog/i] },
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

    const numbers = [
        { label: "Modules", value: modules.length },
        { label: "Submodules", value: modules.reduce((total, module) => total + (module.sections?.length ?? 0), 0) },
        { label: "Videos", value: modules.reduce((total, module) => total + module.videoCount, 0) },
        { label: "Hours", value: Math.floor(modules.reduce((total, module) => total + module.duration, 0) / 360) / 10 },
    ];
    const first = recommendations[0];

    return (
        <section id="find-your-path" className={styles.section} aria-labelledby="path-heading">
            <div className={styles.wrap}>
                <div className={styles.panel}>
                    <svg className={styles.panelLoop} viewBox="0 0 1070 528" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M-20 170C80 170 90 270 70 400S120 560 200 540M640 400C480 400 220 330 220 220S420 130 520 220S560 520 420 560" /></svg>
                    <div id="path-recommendations" className={styles.intro}>
                        <h2 id="path-heading" className={styles.panelTitle}>Start today</h2>
                        <p aria-live="polite">{PATHS[selected].title}: your suggested first modules.</p>
                        {library.isLoading ? <p role="status">Finding your starting modules…</p> : library.isError ? <p role="alert">We couldn’t load the modules. <button type="button" className="underline" onClick={() => void library.refetch()}>Try again</button></p> : !recommendations.length ? <p role="status">Modules for this focus are coming soon. <Link href="/courses" className="underline">Explore the catalogue</Link></p> : <ol className={styles.route}>
                            {recommendations.map((module, index) => <motion.li key={`${selected}-${module.courseId}`} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .22, delay: index * .05 }}>
                                <span>0{index + 1}</span>
                                <div><h3>{module.title}</h3><small>{moduleStory(module.title).focus}</small></div>
                                <span className={styles.cost}><CoursePrice course={module} priceClassName="!text-base font-semibold !text-white" className="justify-end text-xs !text-[#cfc9bc]" /></span>
                                <Link href={`/courses/${encodeURIComponent(module.courseId)}`} aria-label={`Explore ${module.title}`}>Explore</Link>
                            </motion.li>)}
                        </ol>}
                        <dl id="chapter-stats" className={styles.stats}>{numbers.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{library.data ? value : "—"}</dd></div>)}</dl>
                    </div>
                    <div className={styles.form}>
                        <h3>Find your path</h3>
                        <p>Where are you starting from?</p>
                        <div role="group" aria-label="Choose your learning focus" className={styles.choices}>
                            {PATHS.map(({ title, description }, index) => <button key={title} type="button" aria-pressed={selected === index} aria-controls="path-recommendations" onClick={() => setSelected(index)}><strong>{title}</strong><small>{description}{selected === index ? <Check size={17} aria-hidden="true" /> : null}</small></button>)}
                        </div>
                        <Link href={first ? `/courses/${encodeURIComponent(first.courseId)}` : "/courses"} className={styles.pill}>{first ? "Start with module 1" : "Browse modules"}</Link>
                    </div>
                </div>
                <p className={`${styles.notice} mt-5`}>A suggested route, not an access requirement. You can also compare <Link href="/#chapter-plans" className="underline underline-offset-4">membership plans</Link>.</p>
            </div>
        </section>
    );
}
