import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import styles from "./PhantomGuide.module.css";

/** The brand illustration sits within the learning story, without implying an instructor identity. */
export function PhantomGuide() {
    return (
        <section aria-label="The Phantom learning approach" className={styles.guide}>
            <figure className={styles.portrait}><Image src="/brand/phantom-learning-guide.webp" alt="AI-illustrated Phantom brand guide" width={960} height={960} sizes="72px" /></figure>
            <div className={styles.content}><p className={styles.eyebrow}>The Phantom way</p><p className={styles.message}>Clarity before confidence.</p><Link href="/about">Our approach<ArrowUpRight size={13} aria-hidden="true" /></Link><span className={styles.disclosure}>AI-generated brand illustration</span></div>
        </section>
    );
}
