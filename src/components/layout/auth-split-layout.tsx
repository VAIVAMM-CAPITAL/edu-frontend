"use client";

import { ReactNode, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pause, Play } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import styles from "./auth-split-layout.module.css";

interface AuthSplitLayoutProps {
    children: ReactNode;
    title: string;
    subtitle: string;
    staticBackground?: boolean;
}

export function AuthSplitLayout({ children, title, subtitle, staticBackground = false }: AuthSplitLayoutProps) {
    const [paused, setPaused] = useState(false);
    return (
        <div className={styles.layout}>
            <aside className={`${styles.brandPane} ${staticBackground ? styles.staticBackground : paused ? styles.paused : ""}`} aria-label={`${title} academy`}>
                <div className={styles.scene} aria-hidden="true">
                    <div className={styles.light} />
                    {/* Vector artwork stays crisp at 4K and Retina sizes without a video download. */}
                    <svg className={styles.ribbons} viewBox="0 0 3840 2160" preserveAspectRatio="xMidYMid slice" fill="none">
                        <defs>
                            <linearGradient id="auth-gold-silk" x1="320" y1="300" x2="3220" y2="1990" gradientUnits="userSpaceOnUse">
                                <stop stopColor="#352719" /><stop offset=".24" stopColor="#a67b35" /><stop offset=".41" stopColor="#f4de9c" /><stop offset=".49" stopColor="#8d632e" /><stop offset=".62" stopColor="#e3bd68" /><stop offset=".8" stopColor="#795225" /><stop offset="1" stopColor="#201b15" />
                            </linearGradient>
                            <linearGradient id="auth-silk-edge" x1="0" y1="1000" x2="3500" y2="1400" gradientUnits="userSpaceOnUse">
                                <stop stopColor="#d2ad64" stopOpacity="0" /><stop offset=".48" stopColor="#ffe9b2" /><stop offset="1" stopColor="#d2ad64" stopOpacity="0" />
                            </linearGradient>
                        </defs>
                        <g className={styles.flowBack}>
                            <path d="M-600 2080C500 2360 1120 420 1940 940S3100 2270 4440 720" stroke="url(#auth-gold-silk)" strokeWidth="210" opacity=".28" />
                            <path d="M-600 2020C500 2300 1120 360 1940 880S3100 2210 4440 660" stroke="url(#auth-silk-edge)" strokeWidth="3" opacity=".5" />
                        </g>
                        <g className={styles.flowFront}>
                            <path d="M-700 1680C400 510 1430 2570 2460 1300S3680 490 4440 860" stroke="url(#auth-gold-silk)" strokeWidth="280" />
                            <path d="M-700 1540C400 370 1430 2430 2460 1160S3680 350 4440 720" stroke="url(#auth-silk-edge)" strokeWidth="5" opacity=".8" />
                            <path d="M-700 1820C400 650 1430 2710 2460 1440S3680 630 4440 1000" stroke="url(#auth-silk-edge)" strokeWidth="2" opacity=".4" />
                        </g>
                    </svg>
                    <div className={styles.veil} />
                </div>
                <Link href="/" className={styles.home}><ArrowLeft size={16} aria-hidden="true" />Back to home</Link>
                <div className={styles.identity}>
                    <Link href="/" aria-label="Phantom King Global Trading Intelligence, home" className={styles.logo}><BrandLogo size="lg" priority /></Link>
                    <p className={styles.headline}>Learn the markets.<br /><em>Build your own conviction.</em></p>
                    <p className={styles.subtitle}>{subtitle}</p>
                </div>
                <div className={styles.bottom}>
                    <p>Structured modules<span aria-hidden="true"> · </span>Lifetime access</p>
                    {!staticBackground && <button type="button" className={styles.motionToggle} onClick={() => setPaused(value => !value)} aria-pressed={paused} aria-label={paused ? "Play background animation" : "Pause background animation"} title={paused ? "Play background animation" : "Pause background animation"}>
                        {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
                    </button>}
                </div>
            </aside>
            <main id="main-content" className={styles.formPane}>
                <div className={styles.form}>{children}</div>
            </main>
        </div>
    );
}
