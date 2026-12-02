"use client";

import { FormEvent, useState } from "react";
import { CheckIcon } from "@heroicons/react/24/outline";
import { useMutation } from "@tanstack/react-query";

import { requestMutation } from "@/lib/client-api";
import type { MutationResponse } from "@/types/api";

interface CommentFormProps {
  postId: string;
  parentIdx?: number;
  originUser?: string;
  replyToId?: string;
  onComplete: () => void;
  onCancel?: () => void;
}

export const CommentForm = ({
  postId,
  parentIdx,
  originUser,
  replyToId,
  onComplete,
  onCancel,
}: CommentFormProps) => {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [content, setContent] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      requestMutation<MutationResponse>(
        parentIdx ? "/api/re-reply-write" : "/api/reply-write",
        "PUT",
        payload,
      ),
    onSuccess: () => {
      setName("");
      setPassword("");
      setContent("");
      onComplete();
    },
    onError: (error) => {
      setPassword("");
      setErrorMessage(error.message);
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!name.trim() || !password || !content.trim()) {
      setErrorMessage("닉네임, 비밀번호, 내용을 모두 입력해주세요.");
      return;
    }
    setErrorMessage(null);
    mutation.mutate({
      _id: postId,
      idx: parentIdx,
      replyToId,
      name: name.replace(/\s/g, ""),
      password: password.replace(/\s/g, ""),
      content: content.replace(/\n/g, "{br}"),
    });
  };

  return (
    <form className="border-t border-[#666] pt-[10px]" onSubmit={handleSubmit}>
      <div className="relative py-[10px]">
        {originUser && (
          <p className="mb-[10px] text-xs text-muted-foreground">
            @{originUser}에게 답글
          </p>
        )}
        {errorMessage && (
          <p className="mb-[10px] text-destructive">{errorMessage}</p>
        )}
        <div className="mb-[10px] block text-right lg:flex lg:justify-end">
          <label className="mb-[10px] block lg:mb-0 lg:ml-[5px]">
            <span className="sr-only">닉네임</span>
            <input
              id={`comment-name-${parentIdx ?? "new"}`}
              value={name}
              maxLength={40}
              placeholder="닉네임"
              onChange={(event) => setName(event.target.value)}
              className="h-[30px] w-full border border-dashed border-[#ccc] bg-accent pl-[5px] align-middle text-foreground outline-none lg:ml-[5px] lg:w-[200px]"
            />
          </label>
          <label className="mb-[10px] block lg:mb-0 lg:ml-[5px]">
            <span className="sr-only">비밀번호</span>
            <input
              id={`comment-password-${parentIdx ?? "new"}`}
              type="password"
              value={password}
              autoComplete="new-password"
              placeholder="비밀번호"
              onChange={(event) => setPassword(event.target.value)}
              className="h-[30px] w-full border border-dashed border-[#ccc] bg-accent pl-[5px] align-middle text-foreground outline-none lg:ml-[5px] lg:w-[200px]"
            />
          </label>
          <span className="block overflow-hidden text-right lg:ml-[5px]">
            {onCancel && (
              <button
                type="button"
                className="mr-[5px] h-[30px] border border-[#444] px-[10px] text-xs text-foreground hover:bg-[#444] hover:text-white"
                onClick={onCancel}
              >
                취소
              </button>
            )}
            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex h-[30px] items-center justify-center gap-[3px] border border-[#444] px-[10px] text-xs text-foreground hover:bg-[#444] hover:text-white disabled:opacity-50"
            >
              <CheckIcon className="size-3.5" aria-hidden="true" />
              {mutation.isPending ? "저장 중…" : "저장"}
            </button>
          </span>
        </div>
        <label className="block">
          <span className="sr-only">내용</span>
          <textarea
            id={`comment-content-${parentIdx ?? "new"}`}
            value={content}
            maxLength={1000}
            onChange={(event) => setContent(event.target.value)}
            className="min-h-[75px] max-h-[300px] w-full resize-none bg-accent p-[10px] align-top text-xs text-foreground outline-1 outline-dashed outline-input -outline-offset-1"
          />
        </label>
      </div>
    </form>
  );
};
