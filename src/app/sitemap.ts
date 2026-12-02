import type { MetadataRoute } from "next";

import { categoryTree } from "@/data/categories";
import { getCategories, getPublicPostCollection } from "@/lib/server-api";

export const dynamic = "force-dynamic";

const getPostSitemapEntries = async (): Promise<MetadataRoute.Sitemap> => {
  try {
    const firstPage = await getPublicPostCollection();
    const totalPages = Math.ceil(firstPage.total / 10);
    const remainingPages = await Promise.all(
      Array.from({ length: Math.max(totalPages - 1, 0) }, (_, index) =>
        getPublicPostCollection("", { page: index + 2 }),
      ),
    );
    return [firstPage, ...remainingPages].flatMap((collection) =>
      collection.post.map((post) => ({
        url: `https://blog.skydown.co.kr/${post.category}${post.subCategory ? `/${post.subCategory}` : ""}/${post.idx}`,
        lastModified: post.updateDate ?? post.date,
        changeFrequency: "monthly" as const,
        priority: 0.8,
      })),
    );
  } catch {
    return [];
  }
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = [
    "/",
    ...categoryTree(await getCategories().catch(() => [])).flatMap(
      (category) => [
        category.href,
        ...category.children.map((child) => child.href),
      ],
    ),
  ];
  const categoryEntries = paths.map((path) => ({
    url: `https://blog.skydown.co.kr${path}`,
    changeFrequency: path === "/" ? ("daily" as const) : ("weekly" as const),
    priority: path === "/" ? 1 : 0.7,
  }));
  return [...categoryEntries, ...(await getPostSitemapEntries())];
}
