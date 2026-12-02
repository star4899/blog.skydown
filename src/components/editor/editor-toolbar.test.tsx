import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EditorToolbar } from "@/components/editor/editor-toolbar";

describe("EditorToolbar", () => {
  it("원본처럼 글자크기 메뉴를 펼치고 업로드 도구를 같은 툴바에 표시한다", () => {
    render(
      <EditorToolbar
        onCommand={vi.fn()}
        onImageUploadRequest={vi.fn()}
        onFileUploadRequest={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "12px" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "글자크기" }));
    expect(screen.getByRole("button", { name: "12px" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "이미지 추가" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "파일 첨부" }),
    ).toBeInTheDocument();
  });
});
