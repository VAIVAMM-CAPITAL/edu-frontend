"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Award, BookOpen, Check, LockKeyhole, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { formatDuration } from "@/lib/duration";
import styles from "./LearningExperience.module.css";

const STAGES = ["Explore", "Check", "Achieve"] as const;

/** Public, illustrative tour. It never requests media, writes progress or submits a quiz. */
export function LearningExperience() {
    const [stage, setStage] = useState(0);
    const [answer, setAnswer] = useState<number | null>(null);
    const reduced = useReducedMotion();
    const library = useVideoLibrary();
    const modules = library.data?.data ?? [];
    const featuredModule = modules.find(item => /basic.*risk|risk.*management/i.test(item.title)) ?? modules[0];
    const videos = featuredModule?.sections.flatMap(section => section.videos).slice(0, 3) ?? [];
    const href = featuredModule ? `/courses/${encodeURIComponent(featuredModule.courseId)}` : "/courses";

    return (
        <div id="learning-experience" className={styles.composition}>
            <div className={styles.glow} aria-hidden="true" />
            <div className={styles.window}>
                <div className={styles.toolbar}>
                    <span className={styles.lockup}><Image src="/brand/phantom-king-crown-2026.png" alt="" width={32} height={27} />PHANTOM KING</span>
                    <span className={styles.tourLabel}>Interactive product tour</span>
                </div>
                <div role="group" aria-label="Explore the learning experience" className={styles.tabs}>
                    {STAGES.map((label, index) => <button key={label} type="button" aria-pressed={stage === index} aria-controls="learning-tour-content" onClick={() => setStage(index)}><span>0{index + 1}</span>{label}</button>)}
                </div>
                <div id="learning-tour-content" className={styles.stage}>
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div key={stage} initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .18 }}>
                            {stage === 0 ? <>
                                <div className={styles.lessonVisual}>
                                    <span className={styles.visualLabel}>LEARN THE WHY BEHIND THE CHART</span>
                                    <svg viewBox="0 0 480 150" fill="none" aria-hidden="true" className={styles.chart}>
                                        {[30, 65, 100, 135].map(y => <path key={y} d={`M0 ${y}H480`} stroke="currentColor" opacity=".09" />)}
                                        <rect x="290" y="32" width="150" height="60" rx="5" fill="#bfaa75" opacity=".12" />
                                        <rect x="290" y="92" width="150" height="35" rx="5" fill="#bf8f7d" opacity=".12" />
                                        <path d="M12 123L40 112L66 119L93 91L120 103L148 67L174 80L200 59L225 75L253 50L279 67L305 38L334 49L362 25L392 40L424 18L462 30" stroke="#d9bd7d" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={styles.priceLine} />
                                        <path d="M270 92H456" stroke="#d9bd7d" strokeDasharray="4 5" opacity=".6" />
                                        <circle cx="305" cy="38" r="5" fill="#d9bd7d" />
                                    </svg>
                                    <div className={styles.chartCaption}><span><ShieldCheck size={13} aria-hidden="true" />Structure. Context. Risk.</span><span>Illustrative chart</span></div>
                                </div>
                                <div className={styles.lessonHeading}><span>INSIDE A MODULE</span><h2>{featuredModule?.title ?? "A focused path through the markets"}</h2></div>
                                <ol className={styles.lessons}>
                                    {videos.length ? videos.map((video, index) => <li key={video.lessonId}><span className={styles.lessonNumber}>{String(index + 1).padStart(2, "0")}</span><span className={styles.lessonName}>{video.title}</span><span className={styles.duration}>{formatDuration(video.duration)}</span><LockKeyhole size={12} aria-label="Paid module access required" /></li>) : <li className={styles.loading}>{library.isError ? "The catalogue is temporarily unavailable. Explore the learning steps above." : library.isLoading ? "Loading the published curriculum…" : "New learning modules are coming soon."}</li>}
                                </ol>
                            </> : stage === 1 ? <div className={styles.quiz}>
                                <span className={styles.kicker}><BookOpen size={15} aria-hidden="true" />A small check. A stronger understanding.</span>
                                <h2>What is 1% of a practice account with 10,000 units?</h2>
                                <p>Try this illustrative question.</p>
                                <div className={styles.answers}>{[10, 100, 1000].map((value, index) => <button key={value} type="button" aria-pressed={answer === index} onClick={() => setAnswer(index)}><span>{String.fromCharCode(65 + index)}</span>{value.toLocaleString("en-US")} units{answer === index && <Check size={15} aria-hidden="true" />}</button>)}</div>
                                <p className={styles.feedback} role="status">{answer === null ? "Learning checks help you reflect before moving on." : answer === 1 ? "Correct. 10,000 × 0.01 = 100 units. A small percentage can make risk easier to understand." : "Take another look: 1% means dividing by 100. Try again."}</p>
                                <small>Practice example only. This does not count towards your course quiz.</small>
                            </div> : <div className={styles.achievement}>
                                <span className={styles.certificateLabel}>CERTIFICATE PREVIEW</span>
                                <Award size={44} strokeWidth={1.2} aria-hidden="true" />
                                <p className={styles.certificateTitle}>Understanding, earned.</p>
                                <p>Your purchased plan</p>
                                <div className={styles.certificateRule} />
                                <p className={styles.certificateNote}>Complete your purchased plan’s curriculum and required quizzes to earn a plan certificate.</p>
                                <span className={styles.certificateLabel}>YOUR LEARNING. YOUR MILESTONE.</span>
                            </div>}
                        </motion.div>
                    </AnimatePresence>
                </div>
                <div className={styles.windowFooter}><span><LockKeyhole size={13} aria-hidden="true" />Full videos require paid access</span><Link href={href}>View curriculum<ArrowRight size={14} aria-hidden="true" /></Link></div>
            </div>
            <p className={styles.disclosure}>Illustrative interface · Module titles come from the live catalogue</p>
        </div>
    );
}
