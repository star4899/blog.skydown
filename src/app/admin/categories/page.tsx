import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CategoryEditor } from "@/components/category-editor";
import { getCategories, getSession } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "카테고리 관리",
  robots: { index: false, follow: false },
};

export default async function CategoriesPage() {
  const { loginState } = await getSession();
  if (!loginState) redirect("/login?next=%2Fadmin%2Fcategories");
  return <CategoryEditor categories={await getCategories()} />;
}
