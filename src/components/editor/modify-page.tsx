import { notFound, redirect } from "next/navigation";

import { categoryTree } from "@/data/categories";
import { PostForm } from "@/components/editor/post-form";
import { ApiError } from "@/lib/api";
import { getCategories, getPostCollection, getSession } from "@/lib/server-api";

export async function ModifyPage({ idx }: { idx: number }) {
  const session = await getSession().catch(() => ({ loginState: false }));
  if (!session.loginState)
    redirect(`/login?next=${encodeURIComponent(`/modify/${idx}`)}`);
  const collection = await getPostCollection(`modify/${idx}`).catch((error) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });
  const post = collection.post[0];
  if (!post) notFound();
  return (
    <PostForm
      categories={categoryTree(await getCategories())}
      initialPost={post}
    />
  );
}
