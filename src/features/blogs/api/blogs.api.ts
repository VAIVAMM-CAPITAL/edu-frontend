import { apiClient } from "@/lib/api/client";
import type { AxiosError } from "axios";
import type {
  BlogPost,
  BlogFilters,
  BlogListResponse,
  CreateBlogDto,
  UpdateBlogDto,
} from "../types";

/** A post that does not exist is a normal result (null), not an error: callers and React Query would otherwise retry it. */
function isNotFound(error: unknown): boolean {
  return (error as AxiosError | undefined)?.response?.status === 404;
}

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

export const blogsApi = {
  async list(filters: BlogFilters = {}): Promise<BlogListResponse> {
    const { data } = await apiClient.get<BlogListResponse>("/blogs", {
      params: filtersToQuery(filters),
    });
    return data;
  },
  async getBySlug(slug: string): Promise<BlogPost | null> {
    try {
      const { data } = await apiClient.get<BlogPost>(`/blogs/slug/${slug}`);
      return data;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },
  async getById(id: string): Promise<BlogPost | null> {
    try {
      const { data } = await apiClient.get<BlogPost>(`/blogs/${id}`);
      return data;
    } catch (error) {
      if (isNotFound(error)) return null;
      throw error;
    }
  },
  async create(dto: CreateBlogDto): Promise<BlogPost> {
    const { data } = await apiClient.post<BlogPost>("/blogs", dto);
    return data;
  },
  async update(id: string, dto: UpdateBlogDto): Promise<BlogPost> {
    const { data } = await apiClient.patch<BlogPost>(`/blogs/${id}`, dto);
    return data;
  },
  async remove(id: string): Promise<void> {
    await apiClient.delete(`/blogs/${id}`);
  },
  async publish(id: string): Promise<BlogPost> {
    const { data } = await apiClient.post<BlogPost>(`/blogs/${id}/publish`);
    return data;
  },
  async unpublish(id: string): Promise<BlogPost> {
    const { data } = await apiClient.post<BlogPost>(`/blogs/${id}/unpublish`);
    return data;
  },
  async archive(id: string): Promise<BlogPost> {
    const { data } = await apiClient.post<BlogPost>(`/blogs/${id}/archive`);
    return data;
  },
  async feature(id: string, featured: boolean): Promise<BlogPost> {
    const { data } = await apiClient.post<BlogPost>(`/blogs/${id}/feature`, {
      featured,
    });
    return data;
  },
  async related(slug: string, limit = 3): Promise<BlogPost[]> {
    const { data } = await apiClient.get<BlogPost[]>(`/blogs/related/${slug}`, {
      params: { limit },
    });
    return data;
  },
  async adminList(filters: BlogFilters = {}): Promise<BlogListResponse> {
    const { data } = await apiClient.get<BlogListResponse>("/admin/blogs", {
      params: filtersToQuery(filters),
    });
    return data;
  },
};
