"use client";

import { ArrowUturnLeftIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";

import { requestMutation } from "@/lib/client-api";
import type { MutationResponse } from "@/types/api";

export const PostBackButton = () => {
  const router = useRouter();
  const handleBack = (): void => {
    router.back();
  };

  return (
    <button
      type="button"
      className="ml-[10px] inline-flex h-10 w-20 items-center justify-center gap-[5px] bg-brand text-center text-xs text-white"
      onClick={handleBack}
    >
      <ArrowUturnLeftIcon className="size-3.5" aria-hidden="true" />
      목록
    </button>
  );
};

export const PostDeleteButton = ({ postId }: { postId: string }) => {
  const router = useRouter();
  const handleDelete = async (): Promise<void> => {
    if (!window.confirm("게시물을 삭제하시겠습니까?")) return;
    try {
      await requestMutation<MutationResponse>("/api/delete", "DELETE", {
        _id: postId,
      });
      router.replace("/");
      router.refresh();
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "게시물 삭제에 실패했습니다.",
      );
    }
  };
  return (
    <button
      type="button"
      className="ml-[10px] inline-flex h-10 w-20 items-center justify-center gap-[5px] bg-[#da4848] text-center text-xs text-white"
      onClick={handleDelete}
    >
      <TrashIcon className="size-3.5" aria-hidden="true" />
      삭제
    </button>
  );
};
