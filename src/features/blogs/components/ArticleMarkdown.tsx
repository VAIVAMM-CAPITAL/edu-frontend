import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "./BlogArticle.module.css";

const components: Components = {
  // The page already has its one h1: the post title.
  h1: ({ children }) => <h2>{children}</h2>,
  // Wide tables scroll inside the column instead of widening the page.
  table: ({ children }) => <div className={styles.tableScroll} role="region" aria-label="Table" tabIndex={0}><table>{children}</table></div>,
  // The image description doubles as its caption. Spans, because Markdown puts images inside paragraphs.
  img: ({ src, alt }) => (
    <span className={styles.figure}>
      {/* eslint-disable-next-line @next/next/no-img-element -- author-supplied URLs of unknown size */}
      <img src={typeof src === "string" ? src : undefined} alt={alt ?? ""} loading="lazy" />
      {alt ? <span aria-hidden="true" className={styles.caption}>{alt} —</span> : null}
    </span>
  ),
};

export function ArticleMarkdown({ content }: { content: string }) {
  return <div className={styles.body}><ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{content}</ReactMarkdown></div>;
}
