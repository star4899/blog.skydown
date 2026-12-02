import type { Metadata } from "next";

import { PostList } from "@/components/list";
import { PageNav } from "@/components/page-nav";
import { getPostCollection } from "@/lib/server-api";

interface SearchPageProps {
  params: Promise<{ keyword: string[] }>;
  searchParams: Promise<{ page?: string }>;
}

export const generateMetadata = async ({
  params,
}: SearchPageProps): Promise<Metadata> => {
  const keyword = (await params).keyword.join("/");
  return { title: `${keyword} 검색`, robots: { index: false, follow: true } };
};

export default async function SearchPage({
  params,
  searchParams,
}: SearchPageProps) {
  const segments = (await params).keyword;
  const keyword = segments.join("/");
  const page = (await searchParams).page;
  const collection = await getPostCollection(["search", ...segments], { page });
  const pathname = `/search/${encodeURIComponent(keyword)}`;

  return (
    <section aria-label={`${keyword} 검색 결과`}>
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
