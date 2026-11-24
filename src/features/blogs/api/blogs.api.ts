import { apiClient } from "@/lib/api/client";
import type { AxiosError } from "axios";
import type {
  BlogPost,
  BlogFilters,
  BlogListResponse,
  CreateBlogDto,
  UpdateBlogDto,
} from "../types";
function filtersToQuery(filters: BlogFilters): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (filters.search) params.search = filters.search;
  if (filters.category) params.category = filters.category;
  if (filters.tag) params.tag = filters.tag;
  if (filters.status) params.status = filters.status;
  if (filters.authorId) params.authorId = filters.authorId;
  if (filters.featured) params.featured = "true";
  if (filters.page) params.page = filters.page;
  if (filters.limit) params.limit = filters.limit;
  return params;
}

/** A missing post is "not found" (null); every other failure is a real error. */
async function orNullWhenMissing<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    if ((error as AxiosError | undefined)?.response?.status === 404) return null;
    throw error;
  }
}

export const blogsApi = {
  list(filters: BlogFilters = {}): Promise<BlogListResponse> {
    return (async () => {
        const { data } = await apiClient.get<BlogListResponse>("/blogs", {
          params: filtersToQuery(filters),
        });
        return data;
    })();
  },
  getBySlug(slug: string): Promise<BlogPost | null> {
    return orNullWhenMissing(
      async () => {
        const { data } = await apiClient.get<BlogPost>(`/blogs/slug/${slug}`);
        return data;
      }
    );
  },
  getById(id: string): Promise<BlogPost | null> {
    return orNullWhenMissing(
      async () => {
        const { data } = await apiClient.get<BlogPost>(`/blogs/${id}`);
        return data;
      }
    );
  },
  create(dto: CreateBlogDto): Promise<BlogPost> {
    return (async () => {
        const { data } = await apiClient.post<BlogPost>("/blogs", dto);
        return data;
    })();
  },
  update(id: string, dto: UpdateBlogDto): Promise<BlogPost> {
    return (async () => {
        const { data } = await apiClient.patch<BlogPost>(`/blogs/${id}`, dto);
        return data;
    })();
  },
  remove(id: string): Promise<void> {
    return (async () => {
        await apiClient.delete(`/blogs/${id}`);
    })();
  },
  publish(id: string): Promise<BlogPost> {
    return (async () => {
        const { data } = await apiClient.post<BlogPost>(`/blogs/${id}/publish`);
        return data;
    })();
  },
  unpublish(id: string): Promise<BlogPost> {
    return (async () => {
        const { data } = await apiClient.post<BlogPost>(`/blogs/${id}/unpublish`);
        return data;
    })();
  },
  archive(id: string): Promise<BlogPost> {
    return (async () => {
        const { data } = await apiClient.post<BlogPost>(`/blogs/${id}/archive`);
        return data;
    })();
  },
  feature(id: string, featured: boolean): Promise<BlogPost> {
    return (async () => {
        const { data } = await apiClient.post<BlogPost>(`/blogs/${id}/feature`, {
          featured,
        });
        return data;
    })();
  },
  related(slug: string, limit = 3): Promise<BlogPost[]> {
    return (async () => {
        const { data } = await apiClient.get<BlogPost[]>(`/blogs/related/${slug}`, {
          params: { limit },
        });
        return data;
    })();
  },
  adminList(filters: BlogFilters = {}): Promise<BlogListResponse> {
    return (async () => {
        const { data } = await apiClient.get<BlogListResponse>("/admin/blogs", {
          params: filtersToQuery(filters),
        });
        return data;
    })();
  },
};
