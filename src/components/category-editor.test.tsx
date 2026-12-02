import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CategoryEditor } from "@/components/category-editor";
import { requestMutation } from "@/lib/client-api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/client-api", () => ({ requestMutation: vi.fn() }));

const rows = [
  { id: "one", parent_id: null, slug: "one", name: "첫 항목", sort_order: 1 },
  { id: "two", parent_id: null, slug: "two", name: "둘째 항목", sort_order: 2 },
];

describe("CategoryEditor", () => {
  beforeEach(() => {
    vi.mocked(requestMutation).mockReset();
  });

  it("순서 미리보기를 취소하고 표시 이름과 그룹 내 위치만 저장한다", async () => {
    vi.mocked(requestMutation).mockResolvedValueOnce({
      categories: [
        { ...rows[1], name: "새 이름", sort_order: 1 },
        { ...rows[0], sort_order: 2 },
      ],
    });
    const { rerender } = render(<CategoryEditor categories={rows} />);

    const editSecond = () =>
      fireEvent.click(screen.getByRole("button", { name: "둘째 항목 편집" }));
    const moveUp = () =>
      fireEvent.click(screen.getByRole("button", { name: "위로" }));
    editSecond();
    moveUp();
    expect(
      within(screen.getAllByRole("listitem")[0]).getByRole("textbox", {
        name: "카테고리 이름",
      }),
    ).toHaveValue("둘째 항목");

    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("첫 항목");

    editSecond();
    moveUp();
    fireEvent.change(screen.getByRole("textbox", { name: "카테고리 이름" }), {
      target: { value: " 새 이름 " },
    });
    fireEvent.click(screen.getByRole("button", { name: "저장" }));

    await screen.findByText("새 이름");
    expect(requestMutation).toHaveBeenCalledWith(
      "/api/admin/categories/two",
      "PATCH",
      {
        name: "새 이름",
        position: 1,
      },
    );
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("새 이름");

    rerender(
      <CategoryEditor
        categories={[rows[0], { ...rows[1], name: "서버 최신 이름" }]}
      />,
    );
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("첫 항목");
    expect(screen.getByText("서버 최신 이름")).toBeInTheDocument();
  });

  it("기존 카테고리의 주소를 편집하고 저장한다", async () => {
    vi.mocked(requestMutation).mockResolvedValueOnce({
      categories: [rows[0], { ...rows[1], slug: "new-address" }],
    });
    render(<CategoryEditor categories={rows} />);
    fireEvent.click(screen.getByRole("button", { name: "둘째 항목 편집" }));
    const form = screen.getByRole("form", { name: "카테고리 편집" });
    const slug = within(form).getByRole("textbox", { name: "주소" });
    expect(slug).toHaveValue("two");
    fireEvent.change(slug, { target: { value: " new-address " } });
    fireEvent.click(within(form).getByRole("button", { name: "저장" }));

    await screen.findByRole("button", { name: "둘째 항목 편집" });
    expect(requestMutation).toHaveBeenCalledWith(
      "/api/admin/categories/two",
      "PATCH",
      {
        name: "둘째 항목",
        position: 2,
        slug: "new-address",
      },
    );
  });

  it.each([
    ["최상위 카테고리 추가", null],
    ["첫 항목 하위 카테고리 추가", "one"],
  ] as const)("%s에서 이름과 주소를 저장한다", async (button, parentId) => {
    vi.mocked(requestMutation).mockResolvedValueOnce({
      categories: [
        {
          id: "new",
          parent_id: parentId,
          slug: "new-category",
          name: "새 카테고리",
          sort_order: 3,
        },
      ],
    });
    render(<CategoryEditor categories={rows} />);
    fireEvent.click(screen.getByRole("button", { name: button }));
    const form = screen.getByRole("form", { name: "카테고리 추가" });
    fireEvent.change(
      within(form).getByRole("textbox", { name: "카테고리 이름" }),
      {
        target: { value: " 새 카테고리 " },
      },
    );
    fireEvent.change(within(form).getByRole("textbox", { name: "주소" }), {
      target: { value: "new-category" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "추가" }));

    await screen.findByText("새 카테고리");
    expect(requestMutation).toHaveBeenCalledWith(
      "/api/admin/categories",
      "POST",
      {
        name: "새 카테고리",
        slug: "new-category",
        parentId,
      },
    );
    if (parentId !== null) {
      expect(
        screen.queryByRole("button", {
          name: "새 카테고리 하위 카테고리 추가",
        }),
      ).not.toBeInTheDocument();
    }
  });
});
