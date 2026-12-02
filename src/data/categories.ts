export interface CategoryRow {
  id: string;
  parent_id: string | null;
  slug: string;
  name: string;
  sort_order: number;
}

export interface BlogCategory {
  id: string;
  slug: string;
  label: string;
  href: string;
  children: Array<Omit<BlogCategory, "children">>;
}

const reservedRootSlugs = new Set([
  "admin",
  "api",
  "login",
  "logincheck",
  "modify",
  "search",
  "temp",
  "upload",
  "write",
]);

export const categorySlugError = (slug: string, parentId: string | null) => {
  if (!/^[A-Za-z-]{1,80}$/.test(slug))
    return "주소는 영문과 하이픈으로 입력해주세요.";
  if (parentId === null && reservedRootSlugs.has(slug.toLowerCase())) {
    return "블로그에서 이미 사용하는 주소입니다.";
  }
  return null;
};

export const categoryTree = (rows: CategoryRow[]): BlogCategory[] =>
  rows
    .filter((row) => row.parent_id === null)
    .map((root) => ({
      id: root.id,
      slug: root.slug,
      label: root.name,
      href: `/${root.slug}`,
      children: rows
        .filter((row) => row.parent_id === root.id)
        .map((child) => ({
          id: child.id,
          slug: child.slug,
          label: child.name,
          href: `/${root.slug}/${child.slug}`,
        })),
    }));
