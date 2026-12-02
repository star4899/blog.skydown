import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { categoryTree } from "@/data/categories";
import { PostForm } from "@/components/editor/post-form";
import { getCategories, getSession } from "@/lib/server-api";

export const metadata: Metadata = {
  title: "새 게시물",
  robots: { index: false, follow: false },
};

export default async function WritePage() {
  const session = await getSession().catch(() => ({ loginState: false }));
  if (!session.loginState) redirect("/login?next=%2Fwrite");
  return <PostForm categories={categoryTree(await getCategories())} />;
}
