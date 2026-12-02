export type BlogRoute =
  | { kind: "list"; path: string }
  | { kind: "post"; path: string; postIndex: number }
  | { kind: "search"; keyword: string }
  | { kind: "login" }
  | { kind: "write" }
  | { kind: "modify"; postIndex: number }
  | { kind: "invalid" };

const CATEGORY_PATTERN = /^[a-zA-Z-]+$/;
const isPostIndex = (value: string) =>
  /^\d+$/.test(value) &&
  Number.isSafeInteger(Number(value)) &&
  Number(value) > 0;

export const resolveBlogRoute = (segments: string[]): BlogRoute => {
  if (segments.length === 0) {
    return { kind: "list", path: "" };
  }

  const [firstSegment, secondSegment] = segments;

  if (firstSegment === "login" && segments.length === 1) {
    return { kind: "login" };
  }

  if (firstSegment === "write" && segments.length === 1) {
    return { kind: "write" };
  }

  if (
    firstSegment === "modify" &&
    segments.length === 2 &&
    isPostIndex(secondSegment)
  ) {
    return { kind: "modify", postIndex: Number(secondSegment) };
  }

  if (firstSegment === "search") {
    if (segments.length >= 2) {
      return { kind: "search", keyword: segments.slice(1).join("/") };
    }

    return { kind: "invalid" };
  }

  const lastSegment = segments[segments.length - 1];
  const detail = isPostIndex(lastSegment);
  const category = detail ? segments.slice(0, -1) : segments;
  if (
    category.length > 2 ||
    !category.every((entry) => CATEGORY_PATTERN.test(entry))
  ) {
    return { kind: "invalid" };
  }

  const path = `/${segments.join("/")}`;
  return detail
    ? { kind: "post", path, postIndex: Number(lastSegment) }
    : { kind: "list", path };
};
