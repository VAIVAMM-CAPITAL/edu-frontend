import Image from "next/image";
import Link from "next/link";
import { Merriweather } from "next/font/google";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE_URL } from "@/config/site";
import type { BlogPost } from "../types";
import { ArticleMarkdown } from "./ArticleMarkdown";
import styles from "./BlogArticle.module.css";

const merriweather = Merriweather({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-merriweather", display: "swap" });

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "P";

const articleDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

/** The public site's outline button, as used in the footer and course sections. */
const NAV_BUTTON = "h-11 rounded-full border-[var(--fog)] bg-transparent normal-case tracking-normal text-[var(--text-primary)]";

const SHARE = [
  { name: "Facebook", href: (url: string) => `https://www.facebook.com/sharer/sharer.php?u=${url}`, icon: "M14 8.5V6.9c0-.8.5-1 .9-1h2.3V2.1L14 2c-3.500 0-4.300 2.600-4.300 4.300v2.200H7.500v4h2.200V22H14v-9.500h2.900l.4-4z" },
  { name: "X", href: (url: string, title: string) => `https://twitter.com/intent/tweet?url=${url}&text=${title}`, icon: "M18.200 2.200h3.300l-7.200 8.300 8.500 11.200h-6.700l-5.200-6.800-6 6.800H1.700l7.700-8.800L1.300 2.200h6.800l4.700 6.200zM17 19.800h1.800L7.100 4.100h-2z" },
  { name: "LinkedIn", href: (url: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${url}`, icon: "M4.980 3.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM3 9.800h4V21H3zM9.500 9.800h3.800v1.500h.1c.5-1 1.800-1.900 3.700-1.900 4 0 4.700 2.500 4.700 5.800V21h-4v-5.100c0-1.200 0-2.800-1.700-2.800s-2 1.300-2 2.700V21h-4z" },
];

function ShareLinks({ post }: { post: BlogPost }) {
  const url = encodeURIComponent(`${SITE_URL}/blogs/${post.slug}`);
  const title = encodeURIComponent(post.title);
  return (
    <nav aria-label="Share this article" className={styles.share}>
      {SHARE.map(({ name, href, icon }) => (
        <a key={name} href={href(url, title)} target="_blank" rel="noopener noreferrer" aria-label={`Share on ${name}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
        </a>
      ))}
    </nav>
  );
}

/** A published post as an open editorial page: text and images sit directly on the page, never in a card. */
export function BlogArticle({ post }: { post: BlogPost }) {
  const published = post.publishedAt ?? post.updatedAt;
  return (
    <article className={`${merriweather.variable} ${styles.article}`} data-testid="blog-article">
      <div className={styles.back}>
        <Button asChild variant="outline" className={`${NAV_BUTTON} ${styles.backButton}`}><Link href="/blogs"><ArrowLeft aria-hidden="true" />Back to blog</Link></Button>
      </div>
      <header className={styles.opening}>
        <time dateTime={published} className={styles.date}>{articleDate(published)}</time>
        <h1 className={styles.title}>{post.title}</h1>
        {post.category && (
          <div className={styles.chips}>
            <Link href={`/blogs?category=${encodeURIComponent(post.category)}`} className={styles.chip}>{post.category}</Link>
          </div>
        )}
      </header>

      <div className={`${styles.measure} ${styles.lead}`}>
        {post.excerpt && <p className={styles.leadText}>{post.excerpt}</p>}
        <ShareLinks post={post} />
      </div>

      {post.coverImageUrl && (
        <div className={styles.cover}>
          <Image src={post.coverImageUrl} alt="" fill priority sizes="(min-width: 1032px) 1000px, 100vw" className="object-cover" unoptimized />
        </div>
      )}

      <div className={styles.measure}>
        <ArticleMarkdown content={post.content} />
        <footer>
          <div className={styles.author}>
            <span className={styles.person}>
              <span aria-hidden="true" className={styles.initials}>{initials(post.author.name)}</span>
              {post.author.name}
            </span>
            <Button asChild variant="outline" className={NAV_BUTTON}><Link href="/blogs">More blogs<ArrowRight aria-hidden="true" /></Link></Button>
          </div>
          {post.author.bio && <p className={styles.bio}>{post.author.bio}</p>}
          {post.tags.length > 0 && (
            <div className={styles.tags} aria-label="Tags">
              {post.tags.map((tag) => <Link key={tag} href={`/blogs?tag=${encodeURIComponent(tag)}`} className={styles.tag}>{tag}</Link>)}
            </div>
          )}
        </footer>
      </div>
    </article>
  );
}
