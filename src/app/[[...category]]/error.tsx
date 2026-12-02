"use client";

import { ExclamationCircleIcon as AlertCircle } from "@heroicons/react/24/outline";

import { Button } from "@/components/ui/button";

export default function PublicPageError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="flex min-h-80 flex-col items-center justify-center gap-4 text-center">
      <AlertCircle className="size-10 text-destructive" aria-hidden="true" />
      <h1 className="text-2xl font-bold">게시물을 불러오지 못했습니다</h1>
      <p className="text-sm text-muted-foreground">
        잠시 후 다시 시도해주세요.
      </p>
      <Button type="button" onClick={reset}>
        다시 시도
      </Button>
    </section>
  );
}
