import "server-only";
import type { BlogListResponse, BlogPost } from "./types";

// Public rendering never forwards a user's cookies or authorization headers.
async function publicBlogFetch(path: string) {
  const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
  return fetch(`${base}${path}`, { cache: "no-store" });
}

export async function publishedBlogs(query: URLSearchParams): Promise<BlogListResponse> {
  query.set("status", "PUBLISHED");
  const response = await publicBlogFetch(`/blogs?${query}`);
  if (!response.ok) throw new Error("Blog posts could not be loaded");
  return response.json();
}

export async function publishedBlog(slug: string): Promise<BlogPost | null> {
  const response = await publicBlogFetch(`/blogs/slug/${encodeURIComponent(slug)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Blog post could not be loaded");
  const post: BlogPost = await response.json();
  return post.status === "PUBLISHED" ? post : null;
}
