"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { SocialLinks } from "@/components/marketing/SocialLinks";
import { RISK_DISCLAIMER } from "@/config/phantom-content";
import { FOOTER_LINKS } from "./Footer";
import styles from "../../landing.module.css";

export function LandingFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.wrap}>
        <div className={styles.columns}>
          <div><BrandLogo /><p className="mt-4">Master the Markets. Rule Your Future.</p></div>
          {Object.entries(FOOTER_LINKS).map(([title, links]) => (
            <div key={title}><h3>{title}</h3><ul>{links.map((link) => <li key={link.label}><Link href={link.href}>{link.label}</Link></li>)}</ul></div>
          ))}
          <div><h3>Questions before you join?</h3><p>Our team can help you choose a plan or module and answer questions about payments and access.</p><div className={styles.ask}><span>Talk to us</span><Link href="/contact" className={styles.pill}>Contact</Link></div></div>
        </div>
        <p className={styles.risk}><strong>Risk disclosure.</strong> {RISK_DISCLAIMER}</p>
        <div className={styles.legal}><span>© 2026 PHANTOM KING — Global Trading Intelligence. All Rights Reserved.</span><div><SocialLinks /></div></div>
      </div>
    </footer>
  );
}
