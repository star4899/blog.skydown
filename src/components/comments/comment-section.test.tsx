import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CommentSection } from "@/components/comments/comment-section";
import { createPostFixture } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

describe("CommentSection", () => {
  it("댓글, 답글과 삭제 상태를 표시한다", () => {
    const post = createPostFixture({
      reply: [
        {
          idx: 1,
          name: "나무",
          content: "첫 줄{br}둘째 줄",
          view: true,
          date: "2026-08-13",
          slave: [
            {
              idx: 1,
              name: "하늘",
              content: "답글",
              originUser: "나무",
              view: false,
              date: "2026-08-13",
            },
          ],
        },
      ],
    });
    renderWithProviders(
      <CommentSection postId={post._id} replies={post.reply} />,
    );

    expect(screen.getByText("나무")).toBeInTheDocument();
    expect(screen.getByText(/첫 줄/)).toBeInTheDocument();
    expect(screen.getByText("삭제된 답글입니다.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "댓글" })).toBeInTheDocument();
  });
});
