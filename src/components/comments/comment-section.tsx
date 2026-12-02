"use client";

import { useState } from "react";
import {
  ArrowUturnRightIcon,
  ChatBubbleLeftIcon,
  PencilSquareIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { CommentForm } from "@/components/comments/comment-form";
import { requestMutation } from "@/lib/client-api";
import { dateFormat } from "@/lib/util";
import { cn } from "@/lib/utils";
import type { MutationResponse, Reply, ReplyItem } from "@/types/api";

interface CommentSectionProps {
  postId: string;
  replies: Reply[];
}

const CommentBody = ({ content }: { content: string }) => (
  <p className="min-h-5 whitespace-pre-wrap bg-muted p-[10px] text-xs leading-normal break-words">
    {content.split("{br}").join("\n")}
  </p>
);

export const CommentSection = ({ postId, replies }: CommentSectionProps) => {
  const router = useRouter();
  const [replyTarget, setReplyTarget] = useState<{
    parentIdx: number;
    originUser: string;
    replyToId?: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const handleComplete = (): void => {
    setReplyTarget(null);
    router.refresh();
  };

  const handleDelete = async (
    parentIdx: number,
    slaveIdx?: number,
  ): Promise<void> => {
    const password = window.prompt("댓글 비밀번호를 입력해주세요.");
    if (!password) return;
    setErrorMessage(null);
    try {
      await requestMutation<MutationResponse>("/api/reply-delete", "DELETE", {
        _id: postId,
        idx: parentIdx,
        slaveIdx: slaveIdx ?? "0",
        password,
      });
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "댓글 삭제에 실패했습니다.",
      );
    }
  };

  const handleModify = async (
    item: ReplyItem,
    parentIdx: number,
    slaveIdx?: number,
  ): Promise<void> => {
    const content = window.prompt(
      "수정할 내용을 입력해주세요.",
      item.content.split("{br}").join("\n"),
    );
    if (content === null || !content.trim()) return;
    const password = window.prompt("댓글 비밀번호를 입력해주세요.");
    if (!password) return;
    setErrorMessage(null);
    try {
      await requestMutation<MutationResponse>("/api/reply-modify", "PUT", {
        _id: postId,
        idx: parentIdx,
        slaveIdx: slaveIdx ?? "0",
        password,
        content: content.replace(/\n/g, "{br}"),
      });
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "댓글 수정에 실패했습니다.",
      );
    }
  };

  const renderComment = (
    item: ReplyItem,
    parentIdx: number,
    isReply = false,
  ) => (
    <article
      key={`${parentIdx}-${isReply ? item.idx : "parent"}`}
      className={cn(
        "relative py-[10px]",
        isReply && "ml-5 border-l border-border pl-[10px] lg:ml-10",
      )}
    >
      <div>
        <div className="mb-[10px] flex min-h-[30px] flex-wrap items-center gap-x-[10px] px-[5px] text-xs text-muted-foreground">
          {item.originUser && (
            <span className="text-[#ccc]">@{item.originUser}</span>
          )}
          <strong className="text-xs text-foreground">{item.name}</strong>
          <time dateTime={item.date}>{dateFormat(item.date)}</time>
        </div>
        {item.view ? (
          <CommentBody content={item.content} />
        ) : (
          <p className="min-h-5 bg-muted p-[10px] text-xs text-muted-foreground">
            삭제된 {isReply ? "답글" : "댓글"}입니다.
          </p>
        )}
        {item.view && (
          <div className="mt-[10px] flex flex-wrap justify-end gap-[5px]">
            <button
              type="button"
              className="inline-flex h-[30px] items-center justify-center gap-[3px] border border-[#444] px-[10px] text-xs text-foreground hover:bg-[#444] hover:text-white"
              onClick={() =>
                handleModify(item, parentIdx, isReply ? item.idx : undefined)
              }
            >
              <PencilSquareIcon className="size-3.5" aria-hidden="true" />
              수정
            </button>
            <button
              type="button"
              className="inline-flex h-[30px] items-center justify-center gap-[3px] border border-[#444] px-[10px] text-xs text-foreground hover:bg-[#444] hover:text-white"
              onClick={() =>
                handleDelete(parentIdx, isReply ? item.idx : undefined)
              }
            >
              <TrashIcon className="size-3.5" aria-hidden="true" />
              삭제
            </button>
            <button
              type="button"
              className="inline-flex h-[30px] items-center justify-center gap-[3px] border border-[#444] px-[10px] text-xs text-foreground hover:bg-[#444] hover:text-white"
              onClick={() =>
                setReplyTarget({
                  parentIdx,
                  originUser: item.name,
                  replyToId: item.id,
                })
              }
            >
              <ArrowUturnRightIcon className="size-3.5" aria-hidden="true" />
              답글
            </button>
          </div>
        )}
      </div>
    </article>
  );

  return (
    <section
      className="mt-[30px] border-[3px] border-border p-[10px]"
      aria-labelledby="comments-title"
    >
      <h2
        id="comments-title"
        className="flex items-center pb-[10px] text-base font-bold break-all text-foreground"
      >
        <ChatBubbleLeftIcon
          className="size-4 text-primary"
          aria-hidden="true"
        />
        <span className="ml-[10px] text-[11px] font-bold text-muted-foreground">
          댓글
        </span>
      </h2>
      {errorMessage && (
        <p className="mb-[10px] text-destructive">{errorMessage}</p>
      )}
      <div>
        {replies.map((reply) => (
          <div key={reply.idx}>
            {renderComment(reply, reply.idx)}
            {reply.slave.map((item) => renderComment(item, reply.idx, true))}
            {replyTarget?.parentIdx === reply.idx && (
              <CommentForm
                postId={postId}
                parentIdx={reply.idx}
                originUser={replyTarget.originUser}
                replyToId={replyTarget.replyToId}
                onComplete={handleComplete}
                onCancel={() => setReplyTarget(null)}
              />
            )}
          </div>
        ))}
      </div>
      <div>
        <CommentForm postId={postId} onComplete={handleComplete} />
      </div>
    </section>
  );
};
