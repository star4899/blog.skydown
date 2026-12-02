import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { ModifyPage } from "@/components/editor/modify-page";
import { PostList } from "@/components/list";
import { PageNav } from "@/components/page-nav";
import { PostDetail } from "@/components/view";
import { resolveBlogRoute } from "@/domain/routes";
import { ApiError } from "@/lib/api";
import { createPostMetadata } from "@/lib/metadata";
import { getPostCollection } from "@/lib/server-api";

interface PublicPageProps {
  params: Promise<{ category?: string[] }>;
  searchParams: Promise<{ page?: string }>;
}

const loadCollection = async (path: string, page?: string) => {
  try {
    return await getPostCollection(path.replace(/^\//, ""), { page });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login");
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
};

export const generateMetadata = async ({
  params,
}: PublicPageProps): Promise<Metadata> => {
  const segments = (await params).category ?? [];
  const route = resolveBlogRoute(segments);
  if (route.kind === "modify")
    return { title: "게시물 수정", robots: { index: false, follow: false } };
  if (route.kind !== "post") return {};

  try {
    const collection = await loadCollection(route.path);
    const post = collection.post[0];
    return post?.auth
      ? { robots: { index: false, follow: false } }
      : post
        ? createPostMetadata(post)
        : {};
  } catch {
    return {};
  }
};

export default async function PublicPage({
  params,
  searchParams,
}: PublicPageProps) {
  const segments = (await params).category ?? [];
  const route = resolveBlogRoute(segments);
  if (route.kind === "modify") return <ModifyPage idx={route.postIndex} />;
  if (route.kind !== "list" && route.kind !== "post") notFound();

  const page = (await searchParams).page;
  const collection = await loadCollection(
    route.path,
    route.kind === "list" ? page : undefined,
  );

  if (route.kind === "post") {
    const post = collection.post[0];
    if (!post) notFound();
    return <PostDetail post={post} loginState={collection.loginState} />;
  }

  const pathname = route.path || "/";
  return (
    <section aria-label={segments.at(-1) ?? "전체 글"}>
      <PostList collection={collection} />
      <PageNav
        key={`${pathname}:${collection.page}`}
        pathname={pathname}
        currentPage={collection.page || 1}
        total={collection.total}
      />
    </section>
  );
}
