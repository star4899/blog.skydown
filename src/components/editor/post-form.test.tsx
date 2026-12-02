import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PostForm } from "@/components/editor/post-form";
import { requestMutation } from "@/lib/client-api";
import { createPostFixture } from "@/test/fixtures";

vi.mock("@/lib/client-api", () => ({ requestMutation: vi.fn() }));

const { routerBack } = vi.hoisted(() => ({ routerBack: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    back: routerBack,
    refresh: vi.fn(),
    replace: vi.fn(),
  }),
}));

const categories = [
  {
    id: "root",
    slug: "front-end",
    label: "Front-end",
    href: "/front-end",
    children: [
      { id: "child", slug: "html", label: "HTML", href: "/front-end/html" },
    ],
  },
];

describe("PostForm", () => {
  beforeEach(() => {
    routerBack.mockClear();
  });

  it("원본과 같은 표 형식 작성 폼과 새 글 기본값을 표시한다", () => {
    render(<PostForm categories={categories} />);

    expect(
      screen.getByRole("table", { name: "포스트 작성" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "서브 카테고리" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("checkbox", { name: "공개여부" }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "상단고정" }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "작성완료" }),
    ).not.toBeChecked();
    expect(screen.getByRole("button", { name: "저장" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "취소" })).toBeInTheDocument();
  });

  it("카테고리 선택 시 첫 서브 카테고리를 선택하고 토글 문구를 갱신한다", () => {
    render(<PostForm categories={categories} />);

    fireEvent.change(screen.getByRole("combobox", { name: "카테고리" }), {
      target: { value: "front-end" },
    });
    expect(screen.getByRole("combobox", { name: "서브 카테고리" })).toHaveValue(
      "html",
    );

    fireEvent.click(screen.getByRole("checkbox", { name: "공개여부" }));
    expect(screen.getByText("비공개")).toBeInTheDocument();
  });

  it("취소 버튼으로 이전 화면으로 돌아간다", () => {
    render(<PostForm categories={categories} />);

    fireEvent.click(screen.getByRole("button", { name: "취소" }));

    expect(routerBack).toHaveBeenCalledOnce();
  });

  it("Supabase에 파일을 직접 전송하는 동안 글 저장을 막는다", async () => {
    const file = new File(["내용"], "문서.txt", { type: "text/plain" });
    const uploadUrl = "https://example.supabase.co/storage/upload";
    const filename = "12345678-1234-1234-1234-123456789abc.txt";
    let completeTransfer!: (response: Response) => void;
    const transfer = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          completeTransfer = resolve;
        }),
    );
    vi.stubGlobal("fetch", transfer);
    const mutate = vi.mocked(requestMutation);
    mutate
      .mockClear()
      .mockResolvedValueOnce({ filename, uploadUrl, proof: "fixture-proof" })
      .mockResolvedValueOnce([
        { filename, originalname: file.name, size: file.size },
      ]);
    try {
      const { container } = render(
        <PostForm categories={categories} initialPost={createPostFixture()} />,
      );
      fireEvent.change(
        container.querySelector('input[type="file"]:not([accept])')!,
        {
          target: { files: [file] },
        },
      );
      expect(screen.getByRole("button", { name: "저장" })).toBeDisabled();
      fireEvent.submit(container.querySelector("form")!);
      expect(mutate).toHaveBeenCalledTimes(1);
      await act(async () => {});
      expect(transfer).toHaveBeenCalledWith(
        uploadUrl,
        expect.objectContaining({
          method: "PUT",
          body: file,
          credentials: "omit",
        }),
      );
      await act(async () =>
        completeTransfer(new Response(null, { status: 200 })),
      );
      expect(
        await screen.findByRole("link", { name: file.name }),
      ).toHaveAttribute("href", `/temp/${filename}`);
      expect(screen.getByRole("button", { name: "저장" })).toBeEnabled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("첫 하위 카테고리가 생기기 전에 작성된 글의 최상위 분류를 유지한다", () => {
    const initialPost = createPostFixture({
      category: "front-end",
      subCategory: "",
    });
    vi.mocked(requestMutation).mockResolvedValueOnce({ post: [initialPost] });
    render(<PostForm categories={categories} initialPost={initialPost} />);

    const subCategory = screen.getByRole("combobox", { name: "서브 카테고리" });
    expect(subCategory).toHaveValue("");
    expect(
      screen.getByRole("option", { name: "기존 최상위 카테고리 유지" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "저장" }));

    expect(requestMutation).toHaveBeenCalledWith(
      "/api/update",
      "PUT",
      expect.objectContaining({
        categoryId: "root",
        subCategory: "",
      }),
    );
  });
});
