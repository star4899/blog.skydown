import "server-only";

import { cache } from "react";
import { resolveBlogRoute } from "@/domain/routes";
import type { Post, PostCollectionResponse } from "@/types/api";
import { ApiError } from "@/lib/api";
import { getAdminSession } from "@/server/session";
import { rpc } from "@/server/data-api";
import type { CategoryRow } from "@/data/categories";

export const getCategories = cache(() => rpc<CategoryRow[]>("categories"));

export const getSession = async () => ({
  loginState: Boolean(await getAdminSession()),
});

export const getCollection = async (
  path: string | string[],
  page: unknown,
  admin: boolean,
  expandReplies = false,
): Promise<PostCollectionResponse> => {
  const parts = Array.isArray(path) ? path : path.split("/").filter(Boolean);
  const route = resolveBlogRoute(parts);
  if (!["list", "post", "search", "modify"].includes(route.kind))
    throw new ApiError(404, "등록된 게시물이 없습니다.");
  if (route.kind === "modify" && !admin)
    throw new ApiError(401, "로그인이 필요합니다.");
  const pageNumber =
    typeof page === "number" || (typeof page === "string" && /^\d+$/.test(page))
      ? Number(page)
      : NaN;
  const currentPage = Number.isSafeInteger(pageNumber)
    ? Math.min(Math.max(1, pageNumber), 2147483647)
    : 1;
  const isDetail = route.kind === "post" || route.kind === "modify";
  if (route.kind === "search" && route.keyword.length > 500)
    throw new ApiError(400, "검색어가 너무 깁니다.");
  const categories = route.kind === "post" ? parts.slice(0, -1) : parts;
  const result = await rpc<{ post: Post[]; total: number }>("posts_read", {
    p_category:
      route.kind === "post" || route.kind === "list"
        ? (categories[0] ?? null)
        : null,
    p_sub:
      route.kind === "list" || route.kind === "post"
        ? (categories[1] ?? null)
        : null,
    p_idx: isDetail ? route.postIndex : null,
    p_keyword: route.kind === "search" ? route.keyword : null,
    p_page: isDetail ? 1 : currentPage,
    p_admin: admin,
    p_edit: route.kind === "modify",
    p_expand_replies: expandReplies,
  });
  if (isDetail && !result.post.length)
    throw new ApiError(404, "등록된 게시물이 없습니다.");
  return {
    status: 200,
    type: isDetail ? (route.kind === "modify" ? "modify" : "view") : "list",
    loginState: admin,
    isScroll: true,
    redirect: false,
    page: isDetail || !result.post.length ? 0 : currentPage,
    ...result,
  };
};

export const getPostCollection = async (
  path: string | string[] = "",
  {
    page,
    expandReplies,
  }: { page?: string | number; expandReplies?: boolean } = {},
) => getCollection(path, page, Boolean(await getAdminSession()), expandReplies);

export const getPublicPostCollection = (
  path = "",
  { page }: { page?: string | number } = {},
) => getCollection(path, page, false);
