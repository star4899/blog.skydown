export const toSearchPath = (keyword: string): string | null => {
  const normalizedKeyword = keyword.trim();
  if (!normalizedKeyword) return null;
  return `/search/${encodeURIComponent(normalizedKeyword)}`;
};

export const normalizePage = (page: number, totalPages: number): number =>
  Math.min(Math.max(Math.trunc(page) || 1, 1), Math.max(totalPages, 1));

export const getPageHref = (pathname: string, page: number): string =>
  page <= 1 ? pathname : `${pathname}?page=${page}`;
