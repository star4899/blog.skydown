import { describe, expect, it } from "vitest";

import {
  preparePostContent,
  removeManagedImages,
  validatePostDraft,
} from "@/lib/posts";
import type { ImageAsset } from "@/types/api";

describe("validatePostDraft", () => {
  const validDraft = {
    title: "제목",
    author: "관리자",
    category: "develop",
    subCategory: "",
    content: "<p>본문</p>",
  };

  it("필수 글 정보를 검증한다", () => {
    expect(validatePostDraft({ ...validDraft, title: "" })).toBe(
      "제목을 입력해주세요.",
    );
    expect(validatePostDraft({ ...validDraft, author: "a" })).toBe(
      "작성자는 두 글자 이상 입력해주세요.",
    );
    expect(validatePostDraft({ ...validDraft, category: "" })).toBe(
      "카테고리를 선택해주세요.",
    );
    expect(
      validatePostDraft(
        {
          ...validDraft,
          category: "front-end",
          subCategory: "",
        },
        true,
      ),
    ).toBe("하위 카테고리를 선택해주세요.");
    expect(validatePostDraft(validDraft)).toBeNull();
  });
});

describe("preparePostContent", () => {
  it("임시 업로드 이미지 URL을 영구 URL로 변환한다", () => {
    expect(preparePostContent('<p><img src="/temp/image.png" /></p>')).toBe(
      '<p><img src="/upload/image.png" /></p>',
    );
  });
});

describe("removeManagedImages", () => {
  it("제거한 관리 이미지 태그만 본문에서 삭제한다", () => {
    const currentImages: ImageAsset[] = [
      { imgName: "remove.png", registered: false },
      { imgName: "keep.png", registered: true },
    ];
    expect(
      removeManagedImages(
        '<p><img src="/temp/remove.png"><img src="/upload/keep.png"><img src="https://example.com/external.png"></p>',
        currentImages,
        [currentImages[1]],
      ),
    ).toContain("keep.png");
    expect(
      removeManagedImages('<img src="/temp/remove.png">', currentImages, []),
    ).not.toContain("remove.png");
  });
});
