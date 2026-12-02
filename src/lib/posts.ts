import type { ImageAsset } from "@/types/api";

export interface PostDraftValues {
  title: string;
  author: string;
  category: string;
  subCategory: string;
  content: string;
}

export const validatePostDraft = (
  draft: PostDraftValues,
  requiresSubCategory = false,
): string | null => {
  if (!draft.title.trim()) return "제목을 입력해주세요.";
  if (draft.author.trim().length < 2)
    return "작성자는 두 글자 이상 입력해주세요.";
  if (!draft.category) return "카테고리를 선택해주세요.";
  if (requiresSubCategory && !draft.subCategory)
    return "하위 카테고리를 선택해주세요.";
  if (
    !draft.content.replace(/<[^>]+>/g, "").trim() &&
    !/<(?:img|iframe)\b/.test(draft.content)
  )
    return "본문을 입력해주세요.";
  return null;
};

export const preparePostContent = (content: string): string =>
  content.replace(/\/temp\//gi, "/upload/");

export const removeManagedImages = (
  content: string,
  currentImages: ImageAsset[],
  nextImages: ImageAsset[],
): string => {
  const contentElement = document.createElement("div");
  contentElement.innerHTML = content;
  contentElement.querySelectorAll("img").forEach((imageElement) => {
    const imageSource = imageElement.getAttribute("src");
    const matchesCurrentImage = currentImages.some((image) =>
      imageSource?.endsWith(`/${image.imgName}`),
    );
    const matchesNextImage = nextImages.some((image) =>
      imageSource?.endsWith(`/${image.imgName}`),
    );
    if (matchesCurrentImage && !matchesNextImage) imageElement.remove();
  });
  return contentElement.innerHTML;
};
