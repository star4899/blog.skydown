import {
  ChatBubbleLeftIcon,
  ClockIcon,
  PaperClipIcon,
  TagIcon,
} from "@heroicons/react/24/outline";
import Image from "next/image";
import Link from "next/link";

import { getPostPath } from "@/lib/metadata";
import { dateFormat } from "@/lib/util";
import { cn } from "@/lib/utils";
import type { Post } from "@/types/api";

interface PostCardProps {
  post: Post;
}

export const PostCard = ({ post }: PostCardProps) => {
  const image = post.images[0];

  return (
    <article
      className={cn(
        "border-b border-border py-5",
        !post.complete && "not-complete",
      )}
    >
      <Link
        href={getPostPath(post)}
        className={cn(
          "group mb-[10px] block overflow-hidden lg:mb-5",
          image && "lg:relative lg:min-h-[130px] lg:pl-[190px]",
        )}
      >
        <h2
          className={cn(
            "font-noto mb-[10px] overflow-hidden text-[25px] leading-[35px] font-bold text-ellipsis whitespace-nowrap text-foreground group-hover:underline",
            !post.complete && "text-[#aaa]",
          )}
        >
          {post.title}
        </h2>
        {image && (
          <Image
            src={`/upload/${image.imgName}`}
            alt=""
            width={170}
            height={130}
            unoptimized
            className="float-left mr-[10px] h-[110px] w-[110px] border border-[#eee] object-cover lg:absolute lg:top-0 lg:left-0 lg:mr-5 lg:h-[130px] lg:w-[170px]"
          />
        )}
        <p className="mb-[10px] line-clamp-5 min-h-10 overflow-hidden text-[15px] leading-[150%] break-all text-foreground group-hover:underline lg:line-clamp-4 lg:max-h-[90px]">
          {post.content}
        </p>
      </Link>
      <dl className="flex flex-wrap items-center overflow-hidden text-muted-foreground">
        <dt
          className={cn("mr-[5px] pt-0.5", post.auth && "text-destructive")}
          title="카테고리"
        >
          <TagIcon className="size-3" aria-hidden="true" />
          <span className="sr-only">카테고리</span>
        </dt>
        <dd className={cn("leading-[15px]", post.auth && "text-destructive")}>
          {post.subCategoryName ||
            post.subCategory ||
            post.categoryName ||
            post.category}
        </dd>
        <dt className="mr-[5px] ml-5 pt-0.5" title="작성일">
          <ClockIcon className="size-3" aria-hidden="true" />
          <span className="sr-only">작성일</span>
        </dt>
        <dd className="leading-[15px]">
          <time dateTime={post.date}>{dateFormat(post.date)}</time>
        </dd>
        <dt className="mr-[5px] ml-5 pt-0.5" title="첨부파일">
          <PaperClipIcon className="size-3" aria-hidden="true" />
          <span className="sr-only">첨부파일</span>
        </dt>
        <dd className="leading-[15px]">{post.files.length}</dd>
        <dt className="mr-[5px] ml-5 pt-0.5" title="댓글수">
          <ChatBubbleLeftIcon className="size-3" aria-hidden="true" />
          <span className="sr-only">댓글수</span>
        </dt>
        <dd className="leading-[15px]">
          {post.replyCount ?? post.reply.length}
        </dd>
      </dl>
    </article>
  );
};
