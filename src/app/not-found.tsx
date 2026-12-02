import { DocumentTextIcon as FileQuestion } from "@heroicons/react/24/outline";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="flex min-h-96 flex-col items-center justify-center gap-4 text-center">
      <FileQuestion
        className="size-12 text-muted-foreground"
        aria-hidden="true"
      />
      <h1 className="text-3xl font-bold">페이지를 찾을 수 없습니다</h1>
      <p className="text-muted-foreground">
        주소가 변경되었거나 게시물이 존재하지 않습니다.
      </p>
      <Button asChild>
        <Link href="/">홈으로 이동</Link>
      </Button>
    </section>
  );
}
