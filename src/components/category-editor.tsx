"use client";

import { useState, type FormEvent } from "react";
import { PlusIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categorySlugError, type CategoryRow } from "@/data/categories";
import { requestMutation } from "@/lib/client-api";

type Draft = {
  parentId: string | null;
  name: string;
  slug: string;
} & (
  | { mode: "edit"; id: string; position: number; originalSlug: string }
  | { mode: "create" }
);

export function CategoryEditor({ categories }: { categories: CategoryRow[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [overrides, setOverrides] = useState<{
    source: CategoryRow[];
    values: CategoryRow[];
  } | null>(null);
  const saved = overrides?.source === categories ? overrides.values : [];
  const updatedIds = new Set(saved.map((row) => row.id));
  const rows = [
    ...categories.filter((row) => !updatedIds.has(row.id)),
    ...saved,
  ].sort((a, b) => a.sort_order - b.sort_order);

  const reset = () => {
    setDraft(null);
    setError("");
  };

  const startCreate = (parentId: string | null) =>
    setDraft({ mode: "create", parentId, name: "", slug: "" });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || pending) return;
    const name = draft.name.trim();
    if (!name) {
      setError("카테고리 이름을 입력해주세요.");
      return;
    }
    const slug = draft.slug.trim();
    const changesAddress =
      draft.mode === "create" || slug !== draft.originalSlug;
    if (changesAddress) {
      const validation = categorySlugError(slug, draft.parentId);
      if (validation) {
        setError(validation);
        return;
      }
    }

    setPending(true);
    setError("");
    try {
      const response =
        draft.mode === "create"
          ? await requestMutation<{ categories: CategoryRow[] }>(
              "/api/admin/categories",
              "POST",
              { name, slug, parentId: draft.parentId },
            )
          : await requestMutation<{ categories: CategoryRow[] }>(
              `/api/admin/categories/${draft.id}`,
              "PATCH",
              {
                name,
                position: draft.position,
                ...(changesAddress ? { slug } : {}),
              },
            );
      const responseIds = new Set(response.categories.map((row) => row.id));
      setOverrides((current) => ({
        source: categories,
        values: [
          ...(current?.source === categories ? current.values : []).filter(
            (row) => !responseIds.has(row.id),
          ),
          ...response.categories,
        ],
      }));
      reset();
      router.refresh();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "카테고리 저장에 실패했습니다.",
      );
    } finally {
      setPending(false);
    }
  };

  const form = (index = 0, siblingCount = 0) => {
    if (!draft) return null;
    return (
      <form
        aria-label={draft.mode === "create" ? "카테고리 추가" : "카테고리 편집"}
        className="my-2 space-y-2 bg-accent p-2"
        onSubmit={submit}
        noValidate
      >
        <label htmlFor="category-name" className="font-bold">
          카테고리 이름
        </label>
        <Input
          id="category-name"
          autoFocus={draft.mode === "create"}
          value={draft.name}
          maxLength={80}
          disabled={pending}
          aria-describedby={error ? "category-error" : undefined}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
        />
        <label htmlFor="category-slug" className="font-bold">
          주소
        </label>
        <Input
          id="category-slug"
          value={draft.slug}
          maxLength={80}
          disabled={pending}
          spellCheck={false}
          autoCapitalize="none"
          aria-describedby="category-slug-hint"
          onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
        />
        <p id="category-slug-hint" className="text-xs text-muted-foreground">
          {draft.mode === "edit"
            ? "주소를 바꾸면 이 카테고리와 소속 글의 링크가 바뀝니다."
            : "영문과 하이픈을 사용합니다."}
        </p>
        {error && (
          <p id="category-error" role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {draft.mode === "edit" && (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={pending || index === 0}
                onClick={() => setDraft({ ...draft, position: index })}
              >
                위로
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={pending || index === siblingCount - 1}
                onClick={() => setDraft({ ...draft, position: index + 2 })}
              >
                아래로
              </Button>
            </>
          )}
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "저장 중…" : draft.mode === "create" ? "추가" : "저장"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={reset}
          >
            취소
          </Button>
          {error && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setOverrides(null);
                reset();
                router.refresh();
              }}
            >
              최신 목록 확인
            </Button>
          )}
        </div>
      </form>
    );
  };

  const group = (parentId: string | null) => {
    const siblings = rows.filter((row) => row.parent_id === parentId);
    if (draft?.mode === "edit") {
      const editing = siblings.findIndex((row) => row.id === draft.id);
      if (editing !== -1) {
        const [row] = siblings.splice(editing, 1);
        siblings.splice(draft.position - 1, 0, row);
      }
    }

    return (
      <ul className={parentId ? "ml-5" : ""}>
        {siblings.map((row, index) => (
          <li key={row.id} className="border-t border-border">
            {draft?.mode === "edit" && draft.id === row.id ? (
              form(index, siblings.length)
            ) : (
              <div className="flex items-center justify-between gap-2 py-2">
                <span>{row.name}</span>
                <div className="flex gap-2">
                  {parentId === null && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon-sm"
                      disabled={Boolean(draft)}
                      aria-label={`${row.name} 하위 카테고리 추가`}
                      onClick={() => startCreate(row.id)}
                    >
                      <PlusIcon aria-hidden="true" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={Boolean(draft)}
                    aria-label={`${row.name} 편집`}
                    onClick={() =>
                      setDraft({
                        mode: "edit",
                        id: row.id,
                        parentId: row.parent_id,
                        name: row.name,
                        slug: row.slug,
                        originalSlug: row.slug,
                        position: index + 1,
                      })
                    }
                  >
                    편집
                  </Button>
                </div>
              </div>
            )}
            {parentId === null &&
              draft?.mode === "create" &&
              draft.parentId === row.id && <div className="ml-5">{form()}</div>}
            {parentId === null && group(row.id)}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <section className="mx-auto max-w-3xl text-sm">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">카테고리 관리</h2>
        <Button
          type="button"
          size="sm"
          disabled={Boolean(draft)}
          onClick={() => startCreate(null)}
        >
          최상위 카테고리 추가
        </Button>
      </div>
      {draft?.mode === "create" && draft.parentId === null && form()}
      {group(null)}
    </section>
  );
}
