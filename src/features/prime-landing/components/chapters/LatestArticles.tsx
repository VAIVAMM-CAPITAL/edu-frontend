"use client";

import Image from "next/image";
import Link from "next/link";
import { useBlogs } from "@/features/blogs/hooks/use-blogs";
import { PostedTime } from "@/features/blogs/components/PostedTime";
import styles from "../../landing.module.css";

/** The two newest published articles. Nothing is shown until there are some. */
export function LatestArticles() {
  const { data } = useBlogs({ filters: { limit: 2, page: 1 } });
  const posts = data?.data?.slice(0, 2) ?? [];
  if (!posts.length) return null;
  return (
    <section id="latest-articles" className={styles.section} aria-labelledby="articles-heading">
      <div className={styles.wrap}>
        <div className={styles.head}><h2 id="articles-heading">Latest from the blog</h2><p>Short reads on markets, risk and learning to trade with a plan.</p></div>
        <div className={styles.pair}>
          {posts.map((post) => (
            <article key={post.id} className={styles.story}>
              <div className={styles.storyCover}><Image src={post.coverImageUrl || "/brand/phantom-hero-background.png"} alt="" fill sizes="(min-width: 768px) 520px, 100vw" unoptimized={!!post.coverImageUrl} /></div>
              <div className={styles.storyBody}>
                <h3>{post.title}</h3>
                <p>{post.excerpt}</p>
                <div className={styles.when}><span><PostedTime date={post.publishedAt ?? post.updatedAt} /></span>{post.category ? <span>{post.category}</span> : null}</div>
                <Link href={`/blogs/${post.slug}`} className={styles.read} aria-label={`Read ${post.title}`}>Read article</Link>
              </div>
            </article>
          ))}
        </div>
        <p className={styles.center}><Link href="/blogs" className={styles.pill}>View all articles</Link></p>
      </div>
    </section>
  );
}
