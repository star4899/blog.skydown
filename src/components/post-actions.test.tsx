import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PostBackButton } from "@/components/post-actions";

const { routerBack } = vi.hoisted(() => ({
  routerBack: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: routerBack }),
}));

describe("PostBackButton", () => {
  beforeEach(() => {
    routerBack.mockClear();
  });

  it("기존 Vue 구현처럼 브라우저의 이전 화면으로 이동한다", () => {
    render(<PostBackButton />);

    fireEvent.click(screen.getByRole("button", { name: "목록" }));

    expect(routerBack).toHaveBeenCalledOnce();
  });
});
