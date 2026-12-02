import type { Post, PostCollectionResponse } from "@/types/api";

export const createPostFixture = (overrides: Partial<Post> = {}): Post => ({
  _id: "post-id",
  idx: 42,
  title: "Next.js 마이그레이션",
  content: "<p>본문 내용</p>",
  author: "skydown",
  category: "front-end",
  subCategory: "javascript",
  images: [],
  files: [],
  fixed: false,
  complete: true,
  auth: false,
  view: true,
  date: "2026-08-13T00:00:00.000Z",
  reply: [],
  ...overrides,
});

export const createCollectionFixture = (
  overrides: Partial<PostCollectionResponse> = {},
): PostCollectionResponse => ({
  status: 200,
  type: "list",
  loginState: false,
  isScroll: true,
  redirect: false,
  page: 1,
  total: 1,
  post: [createPostFixture()],
  ...overrides,
});
