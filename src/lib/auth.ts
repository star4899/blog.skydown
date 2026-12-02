export interface LoginValues {
  id: string;
  password: string;
  grecaptcha: string;
}

export const validateLogin = ({
  id,
  password,
  grecaptcha,
}: LoginValues): string | null => {
  if (!id.trim()) return "아이디를 입력해주세요.";
  if (!password) return "비밀번호를 입력해주세요.";
  if (!grecaptcha) return "자동 로그인 방지 코드를 확인해주세요.";
  return null;
};

export const getLoginDestination = (pathname: string | null): string => {
  if (
    !pathname ||
    !pathname.startsWith("/") ||
    /[\\\u0000-\u001f]/.test(pathname)
  )
    return "/";
  const origin = "https://blog.skydown.co.kr";
  const target = new URL(pathname, origin);
  if (
    target.origin !== origin ||
    target.pathname.startsWith("//") ||
    /^\/(?:api|login|loginCheck|temp|upload)(?:\/|$)/i.test(target.pathname)
  )
    return "/";
  return target.pathname + target.search;
};
