import type { Metadata } from "next";
import sanitizeHtml from "sanitize-html";

import type { Post } from "@/types/api";

const DESCRIPTION_LENGTH = 160;
const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
};

export const getPostPath = (post: Post): string =>
  `/${post.category}${post.subCategory ? `/${post.subCategory}` : ""}/${post.idx}`;

export const getPostDescription = (html: string): string =>
  sanitizeHtml(html.replace(/<\/(?:p|div|pre|li|h[1-6])>/gi, " "), {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/&(?:amp|lt|gt|quot);/g, (value) => HTML_ENTITIES[value])
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, DESCRIPTION_LENGTH);

export const createPostMetadata = (post: Post): Metadata => {
  const path = getPostPath(post);
  const description = getPostDescription(post.content);

  return {
    title: post.title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      title: post.title,
      description,
      url: path,
      publishedTime: post.date,
      modifiedTime: post.updateDate,
      images: post.images[0]
        ? [`/upload/${post.images[0].imgName}`]
        : ["/images/blog-feed.png"],
    },
  };
};
