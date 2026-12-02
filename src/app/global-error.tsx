"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ko">
      <body className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-bold">화면을 표시할 수 없습니다</h1>
        <p>일시적인 오류가 발생했습니다.</p>
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-black px-4 py-2 text-white"
        >
          다시 시도
        </button>
      </body>
    </html>
  );
}
