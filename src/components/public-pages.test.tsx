import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PostList } from "@/components/list";
import { PostDetail } from "@/components/view";
import { sanitizePostHtml } from "@/components/post-content";
import { createCollectionFixture, createPostFixture } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";

describe("PostList", () => {
  it("게시물의 기존 상세 URL과 메타 정보를 표시한다", () => {
    render(<PostList collection={createCollectionFixture()} />);

    expect(
      screen.getByRole("link", { name: /Next.js 마이그레이션/ }),
    ).toHaveAttribute("href", "/front-end/javascript/42");
    expect(screen.getByText("javascript")).toBeInTheDocument();
    expect(screen.getByTitle("댓글수").nextElementSibling).toHaveTextContent(
      "0",
    );
  });

  it("빈 목록을 정상 상태로 표시한다", () => {
    render(
      <PostList collection={createCollectionFixture({ post: [], total: 0 })} />,
    );

    expect(screen.getByText("등록된 게시물이 없습니다.")).toBeInTheDocument();
  });
});

describe("PostDetail", () => {
  it("본문과 첨부파일을 표시한다", () => {
    const post = createPostFixture({
      files: [
        {
          fileName: "stored.pdf",
          fileOriginName: "guide.pdf",
          size: 2048,
          registered: true,
        },
      ],
    });

    renderWithProviders(<PostDetail post={post} loginState={false} />);

    expect(
      screen.getByRole("heading", { name: post.title }),
    ).toBeInTheDocument();
    expect(screen.getByText("본문 내용")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /guide\.pdf/ })).toHaveAttribute(
      "href",
      "/upload/stored.pdf",
    );
  });

  it("로그인 상태에서 원본 경로를 유지하는 수정 링크를 표시한다", () => {
    const post = createPostFixture({ idx: 42 });

    renderWithProviders(<PostDetail post={post} loginState />);

    const modifyLink = screen.getByRole("link", { name: "수정" });
    expect(modifyLink).toHaveAttribute("href", "/modify/42");
    expect(modifyLink).toHaveClass("inline-flex", "items-center");
  });
});

describe("sanitizePostHtml", () => {
  it("위험한 스크립트와 이벤트 속성을 제거하고 기존 코드 블록을 보존한다", () => {
    const sanitized = sanitizePostHtml(
      '<script>alert(1)</script><p onclick="alert(1)">본문</p><div class="code_box"><pre><code>const a = 1;</code></pre></div>',
    );

    expect(sanitized).not.toContain("script");
    expect(sanitized).not.toContain("onclick");
    expect(sanitized).toContain('class="code_box"');
    expect(sanitized).toContain("<code>const a = 1;</code>");
  });

  it("기존 상대 이미지와 글자 크기를 보존하고 위험한 URL은 제거한다", () => {
    const sanitized = sanitizePostHtml(
      '<font size="4"><img src="/upload/image.png" alt="예시"></font><a href="javascript:alert(1)">위험</a>',
    );

    expect(sanitized).toContain('<font size="4">');
    expect(sanitized).toContain('src="/upload/image.png"');
    expect(sanitized).not.toContain("javascript:");
  });
});
