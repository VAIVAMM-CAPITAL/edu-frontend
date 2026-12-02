import Link from "next/link";
import { MarketingPageShell } from "@/components/marketing/MarketingPageShell";
import { BlogGrid } from "@/features/blogs/components/BlogGrid";
import { publishedBlogs } from "@/features/blogs/public-api";

export const metadata = { title: "Blog", description: "Market education and insights from Phantom King." };

export default async function BlogsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const search = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["search", "category", "tag"]) {
    if (typeof search[key] === "string") query.set(key, search[key].trim());
  }
  const page = Math.max(1, Number(search.page) || 1);
  query.set("page", String(page));
  const result = await publishedBlogs(query).catch(() => null);
  const pageHref = (next: number) => {
    const params = new URLSearchParams(query);
    params.set("page", String(next));
    return `/blogs?${params}`;
  };
  return <MarketingPageShell>
    <main id="main-content" className="mx-auto w-full max-w-7xl space-y-5 px-5 pb-10 pt-24 lg:px-8">
      <h1 className="display text-[var(--text-primary)]" style={{ fontSize: "clamp(26px, 2.5vw, 36px)", lineHeight: 1.15 }}>Phantom King blog</h1>
      <form action="/blogs" method="get" role="search" className="flex max-w-xl flex-wrap gap-2">
        <input aria-label="Search blog posts" name="search" defaultValue={typeof search.search === "string" ? search.search : ""} placeholder="Search posts…" className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-primary px-4 py-2 text-sm text-primary-foreground">Search</button>
        {(search.search || search.category || search.tag) && <Link href="/blogs" className="self-center underline">Clear filters</Link>}
      </form>
      {result ? <>
        {result.data.length ? <BlogGrid posts={result.data} compact /> : <p className="py-12 text-muted-foreground">No published posts found.</p>}
        {result.pagination.totalPages > 1 && <nav aria-label="Blog pagination" className="flex items-center justify-between gap-4">
          {page > 1 ? <Link href={pageHref(page - 1)} className="underline">Previous</Link> : <span />}
          <span>Page {page} of {result.pagination.totalPages}</span>
          {page < result.pagination.totalPages ? <Link href={pageHref(page + 1)} className="underline">Next</Link> : <span />}
        </nav>}
      </> : <div role="alert"><p>Blog posts could not be loaded.</p><Link href="/blogs" className="underline">Try again</Link></div>}
    </main>
  </MarketingPageShell>;
}
