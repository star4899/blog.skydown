import { describe, expect, it } from "vitest";

import { createPostMetadata, getPostDescription } from "@/lib/metadata";
import { createPostFixture } from "@/test/fixtures";

describe("getPostDescription", () => {
  it("HTML을 제거하고 공백을 정리한다", () => {
    expect(getPostDescription("<p>첫 문장</p><pre>const a = 1;</pre>")).toBe(
      "첫 문장 const a = 1;",
    );
  });
});

describe("createPostMetadata", () => {
  it("기존 게시물 URL을 canonical과 Open Graph에 사용한다", () => {
    const post = createPostFixture();
    const metadata = createPostMetadata(post);

    expect(metadata.alternates?.canonical).toBe("/front-end/javascript/42");
    expect(metadata.openGraph).toMatchObject({
      title: post.title,
      url: "/front-end/javascript/42",
      type: "article",
    });
  });
});
