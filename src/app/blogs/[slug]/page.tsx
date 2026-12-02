import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketingPageShell } from "@/components/marketing/MarketingPageShell";
import { BlogArticle } from "@/features/blogs/components/BlogArticle";
import { publishedBlog } from "@/features/blogs/public-api";

type Props = { params: Promise<{ slug: string }> };

/** Title, summary and cover for search results and shared links. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await publishedBlog((await params).slug).catch(() => null);
  if (!post) return { title: "Blog" };
  const url = `/blogs/${post.slug}`;
  const images = post.coverImageUrl ? [post.coverImageUrl] : undefined;
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: url },
    openGraph: { type: "article", url, title: post.title, description: post.excerpt, publishedTime: post.publishedAt, images },
    twitter: { card: "summary_large_image", title: post.title, description: post.excerpt, images },
  };
}

export default async function BlogPage({ params }: Props) {
  const post = await publishedBlog((await params).slug);
  if (!post) notFound();
  return <MarketingPageShell ambient={false}>
    <main id="main-content"><BlogArticle post={post} /></main>
  </MarketingPageShell>;
}
