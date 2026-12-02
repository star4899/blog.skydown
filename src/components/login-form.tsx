"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { LockOpenIcon } from "@heroicons/react/24/outline";
import Script from "next/script";
import { useRouter, useSearchParams } from "next/navigation";

import { getLoginDestination, validateLogin } from "@/lib/auth";
import { requestMutation } from "@/lib/client-api";
import type { MutationResponse } from "@/types/api";

interface RecaptchaApi {
  ready?: (callback: () => void) => void;
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
    },
  ) => number;
  reset: (widgetId: number) => void;
}

declare global {
  interface Window {
    grecaptcha?: RecaptchaApi;
  }
}

export const LoginForm = ({ siteKey }: { siteKey?: string }) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const recaptchaContainerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<number | null>(null);
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [grecaptcha, setGrecaptcha] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const renderRecaptcha = (): void => {
    if (
      !siteKey ||
      !window.grecaptcha ||
      typeof window.grecaptcha.render !== "function" ||
      !recaptchaContainerRef.current ||
      widgetIdRef.current !== null
    )
      return;
    widgetIdRef.current = window.grecaptcha.render(
      recaptchaContainerRef.current,
      {
        sitekey: siteKey,
        callback: setGrecaptcha,
        "expired-callback": () => setGrecaptcha(""),
      },
    );
  };

  const handleRecaptchaReady = (): void => {
    if (!window.grecaptcha) return;
    if (typeof window.grecaptcha.ready === "function") {
      window.grecaptcha.ready(renderRecaptcha);
      return;
    }
    renderRecaptcha();
  };

  useEffect(
    () => () => {
      widgetIdRef.current = null;
    },
    [],
  );

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    const validationMessage = validateLogin({ id, password, grecaptcha });
    if (validationMessage) {
      setErrorMessage(validationMessage);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await requestMutation<MutationResponse>("/api/login", "POST", {
        id: id.trim(),
        password,
        grecaptcha,
      });
      setPassword("");
      const nextPath = searchParams.get("next");
      router.replace(getLoginDestination(nextPath));
      router.refresh();
    } catch (error) {
      setPassword("");
      setGrecaptcha("");
      if (widgetIdRef.current !== null)
        window.grecaptcha?.reset(widgetIdRef.current);
      setErrorMessage(
        error instanceof Error ? error.message : "로그인에 실패했습니다.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {siteKey && (
        <Script
          src="https://www.google.com/recaptcha/api.js?render=explicit"
          strategy="afterInteractive"
          onLoad={handleRecaptchaReady}
          onReady={handleRecaptchaReady}
        />
      )}
      {!siteKey && (
        <p role="status" className="text-center text-destructive">
          관리자 로그인 설정이 필요합니다.
        </p>
      )}
      <section className="px-0 py-[50px] text-center">
        <h3 className="mb-[30px] text-[25px] font-bold text-primary">
          관리자 로그인
        </h3>
        {errorMessage && (
          <p className="mb-[30px] text-destructive">{errorMessage}</p>
        )}
        <form onSubmit={handleSubmit}>
          <div className="mb-5 flex justify-center">
            <label className="sr-only" htmlFor="login-id">
              아이디
            </label>
            <input
              id="login-id"
              type="text"
              autoComplete="username"
              autoFocus
              value={id}
              placeholder="아이디"
              onChange={(event) => setId(event.target.value)}
              className="mr-[5px] h-[45px] w-1/2 max-w-[250px] border-2 border-[#36738e] bg-[rgba(63,135,166,0.2)] pl-[10px] text-black outline-none placeholder:text-black/60 focus:bg-primary focus:text-white focus:placeholder:text-white"
            />
            <label className="sr-only" htmlFor="login-password">
              비밀번호
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              placeholder="비밀번호"
              onChange={(event) => setPassword(event.target.value)}
              className="mr-[5px] h-[45px] w-1/2 max-w-[250px] border-2 border-[#36738e] bg-[rgba(63,135,166,0.2)] pl-[10px] text-black outline-none placeholder:text-black/60 focus:bg-primary focus:text-white focus:placeholder:text-white"
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-[45px] w-20 items-center justify-center gap-[3px] bg-primary text-center text-xs text-white disabled:opacity-50"
            >
              <LockOpenIcon className="size-3.5" aria-hidden="true" />
              <span>{isSubmitting ? "로그인 중…" : "로그인"}</span>
            </button>
          </div>
          <div className="mb-5 flex justify-center">
            <div
              ref={recaptchaContainerRef}
              className="min-h-[78px] overflow-x-auto"
              aria-label="자동 로그인 방지"
            />
          </div>
        </form>
      </section>
    </>
  );
};
