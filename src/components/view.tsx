import { DocumentTextIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

import { AttachmentList } from "@/components/attachment-list";
import { CommentSection } from "@/components/comments/comment-section";
import { PostBackButton, PostDeleteButton } from "@/components/post-actions";
import { PostContent } from "@/components/post-content";
import { dateFormat } from "@/lib/util";
import { cn } from "@/lib/utils";
import type { Post } from "@/types/api";

interface PostDetailProps {
  post: Post;
  loginState: boolean;
}

export const PostDetail = ({ post, loginState }: PostDetailProps) => {
  const categoryPath = `/${post.category}${post.subCategory ? `/${post.subCategory}` : ""}`;

  return (
    <div
      className={cn(
        "view relative",
        !post.complete &&
          "before:fixed before:top-[130px] before:left-1/2 before:-translate-x-1/2 before:text-[25px] before:font-bold before:text-[#f5f5f5] before:content-['작성이_완료되지_않은_포스팅입니다.']",
      )}
    >
      <h3 className="text-2xl leading-[normal] font-bold break-all text-foreground">
        {post.title}
      </h3>
      <div className="overflow-hidden border-0 py-[15px] pb-[10px]">
        <span className="float-left w-1/2 overflow-hidden text-ellipsis whitespace-nowrap text-primary before:mr-[5px] before:text-muted-foreground before:content-['By']">
          {post.author}
        </span>
        <span className="float-right">
          <time dateTime={post.date}>{dateFormat(post.date)}</time>
        </span>
      </div>
      <div className="mb-[30px] overflow-hidden">
        <span className="float-left w-1/2 overflow-hidden text-ellipsis whitespace-nowrap text-primary before:mr-[10px] before:text-muted-foreground before:content-['category']">
          <Link
            href={categoryPath}
            className="text-primary transition-colors hover:text-destructive"
          >
            {post.subCategoryName ||
              post.subCategory ||
              post.categoryName ||
              post.category}
          </Link>
        </span>
        <span
          className={cn(
            "float-right text-muted-foreground",
            post.auth && "text-destructive",
          )}
        >
          {post.auth ? "비공개" : "전체공개"}
        </span>
      </div>
      <PostContent html={post.content} />
      <AttachmentList files={post.files} />
      <div className="flex justify-end pt-5 leading-10">
        {loginState && (
          <>
            <PostDeleteButton postId={post._id} />
            <Link
              href={`/modify/${post.idx}`}
              className="ml-[10px] inline-flex h-10 w-20 items-center justify-center gap-[5px] bg-brand text-center text-xs text-white"
            >
              <DocumentTextIcon className="size-3.5" aria-hidden="true" />
              수정
            </Link>
          </>
        )}
        <PostBackButton />
      </div>
      <CommentSection postId={post._id} replies={post.reply} />
    </div>
  );
};
